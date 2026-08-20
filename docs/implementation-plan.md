# VS Code Extension: .NET API Resource Scaffolder — Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Build a TypeScript VS Code extension exposing a single command that asks the developer to choose *with* or *without* interfaces and to enter the model name, then writes the controller, service, and repository boilerplates (each with CRUD) into the `controllers/`, `services/`, and `repositories/` folders — signalling the developer to create the model when it doesn't already exist.

**Architecture:** A thin VS Code integration layer (commands, QuickPick/InputBox prompts, workspace file I/O) wrapping a *pure, unit-testable core* (naming, model detection, template rendering). Generated C# follows a clean layered pattern: Controller → Service (interface + impl) → Repository (interface + impl) → Model. Repository methods are generated as stubs that `throw new NotImplementedException();` for the developer to implement the data-access body. Files are placed in lowercase folders `controllers/`, `services/`, `repositories/`, and `models/`. The core modules never import `vscode`, so they run under plain mocha without the VS Code runtime.

**Tech Stack:** TypeScript 5.x, `@types/vscode` / `vscode` engine `^1.85.0`, `tsc` (compile to `out/`), mocha + `@vscode/test-electron` (unit + integration tests), `vsce` (packaging). Generated C# targets ASP.NET Core (.NET 6+), C# 10.

---

## Command UX

1. Developer installs the extension and runs **".NET API Scaffold: Generate Resource"** (command palette or Explorer context menu).
2. The command prompts, in order: **(a)** generate *with* or *without* interfaces, **(b)** the model name (e.g. `Product`).
3. If the model doesn't exist in the workspace, the command signals the developer and offers to create a stub model.
4. The command writes the boilerplate `{Model}Controller.cs`, `{Model}Service.cs` (+ `I{Model}Service.cs` when interfaces are chosen), and `{Model}Repository.cs` (+ `I{Model}Repository.cs`) into the configured `controllers/`, `services/`, and `repositories/` folders.

---

## Current Context / Assumptions

- Workspace `/Users/ciccio/Documents/api-boilerplate` is **empty** — this is a from-scratch extension project (not an extension *for* an existing codebase).
- Node `v23.2.0`, npm `11.4.2` are available.
- The extension is for any .NET API workspace the developer opens — it must detect the host project's namespace and place files in conventional folders.
- **Model key is assumed to be `int Id`.** The scaffold assumes the resource has an integer identity column.
- **Repository methods are generated as stubs that `throw new NotImplementedException();`** in every CRUD method. The developer fills in the real data-access body (EF Core, Dapper, etc.). Generated code compiles cleanly but the methods intentionally throw until implemented.
- The generated code emits **explicit `using` directives** for `System.Collections.Generic` and `System.Threading.Tasks`, so it compiles whether or not the host project enables `ImplicitUsings`.

---

## Extension Project Layout (target)

```
api-boilerplate/
├── package.json                    # manifest: contributes command + config + menu
├── tsconfig.json
├── .vscodeignore
├── .gitignore
├── .vscode/
│   ├── launch.json                 # F5 "Run Extension"
│   └── tasks.json                  # tsc watch
├── src/
│   ├── extension.ts                # activate(): register command
│   ├── commands/
│   │   └── generateResource.ts     # orchestration: prompts → plan → write
│   ├── scaffold/                   # PURE LOGIC (no `vscode` import) — unit-tested
│   │   ├── types.ts
│   │   ├── naming.ts               # toPascalCase, pluralize
│   │   ├── modelParsing.ts         # parseProperties, findClass
│   │   ├── modelLocator.ts         # locateModel (thin vscode wrapper)
│   │   ├── namespaceDetector.ts    # detectRootNamespace (vscode wrapper)
│   │   ├── scaffoldPlanner.ts      # buildScaffoldPlan → ScaffoldFile[]
│   │   ├── fileWriter.ts           # writeScaffoldFiles (vscode wrapper)
│   │   └── templates/
│   │       ├── controller.ts
│   │       ├── service.ts
│   │       ├── repository.ts
│   │       └── model.ts
├── src/test/
│   ├── unit/                       # mocha, no vscode runtime
│   │   ├── naming.test.ts
│   │   ├── modelParsing.test.ts
│   │   └── templates.test.ts
│   ├── suite/                      # @vscode/test-electron integration
│   │   ├── index.ts
│   │   └── extension.test.ts
│   └── runTest.ts
├── README.md
└── CHANGELOG.md
```

---

## Phase 0 — Project Scaffolding

### Task 1: Initialize the project manifest

**Objective:** Create the npm project, TypeScript config, and VS Code manifest.

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `.vscodeignore`

**Step 1: Write `package.json`**

```json
{
  "name": "dotnet-api-scaffold",
  "displayName": ".NET API Scaffold",
  "description": "Generate .NET API resources (Controller, Service, Repository) with CRUD operations.",
  "version": "0.1.0",
  "publisher": "azraevaen",
  "engines": { "vscode": "^1.85.0" },
  "categories": ["Other"],
  "main": "./out/extension.js",
  "contributes": {
    "commands": [
      {
        "command": "dotnetApiScaffold.generateResource",
        "title": ".NET API Scaffold: Generate Resource"
      }
    ],
    "menus": {
      "explorer/context": [
        { "command": "dotnetApiScaffold.generateResource", "group": "navigation" }
      ]
    },
    "configuration": {
      "title": ".NET API Scaffold",
      "properties": {
        "dotnetApiScaffold.folders.controllers": {
          "type": "string", "default": "controllers",
          "description": "Folder for generated controllers."
        },
        "dotnetApiScaffold.folders.services": {
          "type": "string", "default": "services",
          "description": "Folder for generated services."
        },
        "dotnetApiScaffold.folders.repositories": {
          "type": "string", "default": "repositories",
          "description": "Folder for generated repositories."
        },
        "dotnetApiScaffold.folders.models": {
          "type": "string", "default": "models",
          "description": "Folder for generated models."
        },
        "dotnetApiScaffold.defaultWithInterfaces": {
          "type": "boolean", "default": true,
          "description": "Default answer for the 'generate interfaces' prompt."
        },
        "dotnetApiScaffold.rootNamespace": {
          "type": "string", "default": "",
          "description": "Override root namespace. Leave empty to auto-detect from .csproj."
        }
      }
    }
  },
  "scripts": {
    "compile": "tsc -p ./",
    "watch": "tsc -watch -p ./",
    "pretest": "npm run compile",
    "test:unit": "mocha \"out/test/unit/**/*.test.js\"",
    "test:integration": "node ./out/test/runTest.js",
    "package": "vsce package"
  },
  "devDependencies": {
    "@types/mocha": "^10.0.6",
    "@types/node": "^20.11.0",
    "@types/vscode": "^1.85.0",
    "@vscode/test-electron": "^2.3.9",
    "mocha": "^10.2.0",
    "typescript": "^5.3.3"
  }
}
```

**Step 2: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2022",
    "lib": ["ES2022"],
    "outDir": "out",
    "rootDir": "src",
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "out"]
}
```

**Step 3: Write `.gitignore`**

```
node_modules/
out/
dist/
*.vsix
.vscode-test/
```

**Step 4: Write `.vscodeignore`**

```
.vscode/**
src/**
tsconfig.json
**/*.map
**/*.test.js
.gitignore
```

**Step 5: Install dependencies and verify compile**

```bash
npm install
```
Expected: `package-lock.json` created, `node_modules/` populated, no peer errors.

**Step 6: Commit**

```bash
git init && git add -A && git commit -m "chore: scaffold extension manifest, tsconfig, ignores"
```

---

### Task 2: VS Code debug/run configuration

**Objective:** Enable F5 to launch the extension in the Extension Development Host.

**Files:**
- Create: `.vscode/launch.json`
- Create: `.vscode/tasks.json`

**Step 1: Write `.vscode/launch.json`**

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Run Extension",
      "type": "extensionHost",
      "request": "launch",
      "args": ["--extensionDevelopmentPath=${workspaceFolder}"],
      "outFiles": ["${workspaceFolder}/out/**/*.js"],
      "preLaunchTask": "${defaultBuildTask}"
    }
  ]
}
```

**Step 2: Write `.vscode/tasks.json`**

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "type": "npm",
      "script": "watch",
      "problemMatcher": "$tsc-watch",
      "isBackground": true,
      "presentation": { "reveal": "never" },
      "group": { "kind": "build", "isDefault": true }
    }
  ]
}
```

**Step 3: Verify** — open the folder in VS Code, press F5. The Extension Development Host window opens with no errors in the Debug Console.

**Step 4: Commit**

```bash
git add .vscode && git commit -m "chore: add launch and tasks config"
```

---

## Phase 1 — Pure Core Logic (TDD, no `vscode` import)

> These modules are unit-tested under plain mocha. `scaffold/types.ts` is a dependency of everything in this phase.

### Task 3: Core types

**Objective:** Define the shared domain types used across the core.

**Files:**
- Create: `src/scaffold/types.ts`

**Step 1: Write `src/scaffold/types.ts`**

```typescript
export interface ResourceConfig {
  /** PascalCase resource name, e.g. "Product". */
  resourceName: string;
  /** Pluralized name for the controller, e.g. "Products". */
  pluralName: string;
  /** Root namespace of the host project, e.g. "MyApp.Api". */
  namespace: string;
  /** Namespace where the model lives (defaults to `namespace.Models`). */
  modelNamespace: string;
  /** Whether interfaces should be generated. */
  useInterfaces: boolean;
  /** Whether an existing model class was located (suppress model generation). */
  modelFound: boolean;
}

export interface ScaffoldFile {
  /** Path relative to the target project folder, e.g. "controllers/ProductsController.cs". */
  relativePath: string;
  content: string;
}

export interface PropertyInfo {
  type: string;
  name: string;
}

export interface ModelInfo {
  found: boolean;
  namespace?: string;
  filePath?: string;
  properties: PropertyInfo[];
}
```

**Step 2: Compile**

Run: `npm run compile`
Expected: exit 0, `out/scaffold/types.js` emitted.

**Step 3: Commit**

```bash
git add src/scaffold/types.ts && git commit -m "feat: add scaffold core types"
```

---

### Task 4: Naming utilities (PascalCase + pluralize)

**Objective:** Convert arbitrary input to PascalCase and pluralize controller names.

**Files:**
- Create: `src/scaffold/naming.ts`
- Test: `src/test/unit/naming.test.ts`

**Step 1: Write failing test**

```typescript
import * as assert from 'assert';
import { toPascalCase, pluralize } from '../../scaffold/naming';

describe('toPascalCase', () => {
  it('capitalizes a single lowercase word', () => {
    assert.strictEqual(toPascalCase('product'), 'Product');
  });
  it('normalizes snake/kebab/spaced input', () => {
    assert.strictEqual(toPascalCase('product_catalog'), 'ProductCatalog');
    assert.strictEqual(toPascalCase('product-catalog'), 'ProductCatalog');
    assert.strictEqual(toPascalCase('product catalog'), 'ProductCatalog');
  });
  it('preserves already-PascalCase input', () => {
    assert.strictEqual(toPascalCase('ProductCatalog'), 'ProductCatalog');
  });
  it('collapses leading/trailing separators', () => {
    assert.strictEqual(toPascalCase('  product  '), 'Product');
  });
});

describe('pluralize', () => {
  it('appends s by default', () => {
    assert.strictEqual(pluralize('Product'), 'Products');
  });
  it('handles s/x/z/ch/sh -> es', () => {
    assert.strictEqual(pluralize('Box'), 'Boxes');
    assert.strictEqual(pluralize('Match'), 'Matches');
  });
  it('handles consonant + y -> ies', () => {
    assert.strictEqual(pluralize('Category'), 'Categories');
  });
  it('keeps vowel + y as s', () => {
    assert.strictEqual(pluralize('Day'), 'Days');
  });
});
```

**Step 2: Run test to verify failure**

Run: `npm run compile && npx mocha "out/test/unit/naming.test.js"`
Expected: FAIL — `Cannot find module '../../scaffold/naming'`.

**Step 3: Write implementation**

```typescript
export function toPascalCase(input: string): string {
  const words = input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean);
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

export function pluralize(word: string): string {
  if (/[^aeiou]y$/i.test(word)) {
    return word.slice(0, -1) + 'ies';
  }
  if (/(s|x|z|ch|sh)$/i.test(word)) {
    return word + 'es';
  }
  return word + 's';
}
```

**Step 4: Run test to verify pass**

Run: `npx mocha "out/test/unit/naming.test.js"`
Expected: PASS — 9 passing.

**Step 5: Commit**

```bash
git add src/scaffold/naming.ts src/test/unit/naming.test.ts && git commit -m "feat: add naming utilities with tests"
```

---

### Task 5: Model property parsing (pure)

**Objective:** Parse `public Type Name { get; set; }` properties and detect a class declaration, so the scaffold can decide whether a model exists and (later) generate richer CRUD.

**Files:**
- Create: `src/scaffold/modelParsing.ts`
- Test: `src/test/unit/modelParsing.test.ts`

**Step 1: Write failing test**

```typescript
import * as assert from 'assert';
import { parseProperties, findClass } from '../../scaffold/modelParsing';

const SAMPLE = `
namespace MyApp.Api.Models;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public DateTime CreatedAt { get; set; }
}
`;

describe('parseProperties', () => {
  it('extracts type and name for simple auto-properties', () => {
    const props = parseProperties(SAMPLE);
    assert.deepStrictEqual(props, [
      { type: 'int', name: 'Id' },
      { type: 'string', name: 'Name' },
      { type: 'decimal', name: 'Price' },
      { type: 'DateTime', name: 'CreatedAt' },
    ]);
  });
  it('returns empty for no properties', () => {
    assert.deepStrictEqual(parseProperties('class Empty { }'), []);
  });
  it('handles generic collection types', () => {
    const props = parseProperties('public List<string> Tags { get; set; }');
    assert.deepStrictEqual(props, [{ type: 'List<string>', name: 'Tags' }]);
  });
});

describe('findClass', () => {
  it('finds a class by name', () => {
    assert.strictEqual(findClass(SAMPLE, 'Product'), true);
    assert.strictEqual(findClass(SAMPLE, 'Missing'), false);
  });
});
```

**Step 2: Run to verify failure**

Run: `npx mocha "out/test/unit/modelParsing.test.js"`
Expected: FAIL — module not found.

**Step 3: Write implementation**

```typescript
import { PropertyInfo } from './types';

const PROPERTY_RE = /public\s+([\w<>\[\]\.\?]+)\s+(\w+)\s*\{\s*get;\s*(?:set;\s*)?\}/g;

export function parseProperties(source: string): PropertyInfo[] {
  const props: PropertyInfo[] = [];
  for (const match of source.matchAll(PROPERTY_RE)) {
    props.push({ type: match[1], name: match[2] });
  }
  return props;
}

export function findClass(source: string, className: string): boolean {
  const classRe = new RegExp(`\\bclass\\s+${className}\\b`);
  return classRe.test(source);
}
```

**Step 4: Run to verify pass**

Run: `npx mocha "out/test/unit/modelParsing.test.js"`
Expected: PASS — 5 passing.

**Step 5: Commit**

```bash
git add src/scaffold/modelParsing.ts src/test/unit/modelParsing.test.ts && git commit -m "feat: add model property parsing with tests"
```

---

### Task 6: Controller template

**Objective:** Render a full ASP.NET Core CRUD controller from a `ResourceConfig`.

**Files:**
- Create: `src/scaffold/templates/controller.ts`
- Test: `src/test/unit/templates.test.ts`

**Step 1: Write failing test**

```typescript
import * as assert from 'assert';
import { renderController } from '../../scaffold/templates/controller';
import { ResourceConfig } from '../../scaffold/types';

const base: ResourceConfig = {
  resourceName: 'Product',
  pluralName: 'Products',
  namespace: 'MyApp.Api',
  modelNamespace: 'MyApp.Api.Models',
  useInterfaces: true,
  modelFound: true,
};

describe('renderController', () => {
  it('declares the correct controller class and route', () => {
    const out = renderController(base);
    assert.match(out, /public class ProductsController : ControllerBase/);
    assert.match(out, /\[Route\("api\/\[controller\]"\)\]/);
  });
  it('injects the service interface when useInterfaces', () => {
    const out = renderController(base);
    assert.match(out, /private readonly IProductService _service/);
    assert.match(out, /ProductsController\(IProductService service\)/);
  });
  it('injects the concrete service when no interfaces', () => {
    const out = renderController({ ...base, useInterfaces: false });
    assert.match(out, /private readonly ProductService _service/);
    assert.doesNotMatch(out, /IProductService/);
  });
  it('emits all five CRUD endpoints', () => {
    const out = renderController(base);
    for (const verb of ['GetAll', 'GetById', 'Create', 'Update', 'Delete']) {
      assert.ok(out.includes(verb), `missing ${verb}`);
    }
  });
});
```

**Step 2: Run to verify failure**

Run: `npm run compile && npx mocha "out/test/unit/templates.test.js"`
Expected: FAIL — module not found.

**Step 3: Write implementation**

```typescript
import { ResourceConfig } from '../types';

export function renderController(cfg: ResourceConfig): string {
  const serviceType = cfg.useInterfaces
    ? `I${cfg.resourceName}Service`
    : `${cfg.resourceName}Service`;
  const M = cfg.resourceName;
  return `using Microsoft.AspNetCore.Mvc;
using System.Collections.Generic;
using System.Threading.Tasks;
using ${cfg.namespace}.Services;
using ${cfg.modelNamespace};

namespace ${cfg.namespace}.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ${cfg.pluralName}Controller : ControllerBase
{
    private readonly ${serviceType} _service;

    public ${cfg.pluralName}Controller(${serviceType} service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<${M}>>> GetAll()
    {
        var items = await _service.GetAllAsync();
        return Ok(items);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<${M}>> GetById(int id)
    {
        var item = await _service.GetByIdAsync(id);
        if (item is null)
            return NotFound();
        return Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<${M}>> Create(${M} model)
    {
        var created = await _service.CreateAsync(model);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ${M} model)
    {
        var updated = await _service.UpdateAsync(id, model);
        if (updated is null)
            return NotFound();
        return Ok(updated);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await _service.DeleteAsync(id);
        if (!deleted)
            return NotFound();
        return NoContent();
    }
}
`;
}
```

**Step 4: Run to verify pass**

Run: `npx mocha "out/test/unit/templates.test.js"`
Expected: PASS — 4 passing.

**Step 5: Commit**

```bash
git add src/scaffold/templates/controller.ts src/test/unit/templates.test.ts && git commit -m "feat: add controller template"
```

---

### Task 7: Service templates (interface + impl)

**Objective:** Render the service interface and implementation, honoring the `useInterfaces` flag.

**Files:**
- Create: `src/scaffold/templates/service.ts`
- Modify: `src/test/unit/templates.test.ts` (append describe block)

**Step 1: Append failing tests to `templates.test.ts`**

```typescript
import { renderService, renderServiceInterface } from '../../scaffold/templates/service';

describe('renderServiceInterface', () => {
  it('declares the CRUD contract', () => {
    const out = renderServiceInterface(base);
    assert.match(out, /public interface IProductService/);
    for (const m of ['GetAllAsync', 'GetByIdAsync', 'CreateAsync', 'UpdateAsync', 'DeleteAsync']) {
      assert.ok(out.includes(m), `missing ${m}`);
    }
  });
});

describe('renderService', () => {
  it('implements the interface when useInterfaces', () => {
    const out = renderService(base);
    assert.match(out, /public class ProductService : IProductService/);
    assert.match(out, /IProductRepository _repository/);
  });
  it('omits interface when useInterfaces=false', () => {
    const out = renderService({ ...base, useInterfaces: false });
    assert.match(out, /public class ProductService/);
    assert.doesNotMatch(out, /: IProductService/);
    assert.match(out, /ProductRepository _repository/);
  });
});
```

**Step 2: Run to verify failure**

Run: `npx mocha "out/test/unit/templates.test.js"`
Expected: FAIL — `renderService`/`renderServiceInterface` not exported.

**Step 3: Write implementation**

```typescript
import { ResourceConfig } from '../types';

export function renderServiceInterface(cfg: ResourceConfig): string {
  const M = cfg.resourceName;
  return `using System.Collections.Generic;
using System.Threading.Tasks;
using ${cfg.modelNamespace};

namespace ${cfg.namespace}.Services;

public interface I${M}Service
{
    Task<IEnumerable<${M}>> GetAllAsync();
    Task<${M}?> GetByIdAsync(int id);
    Task<${M}> CreateAsync(${M} model);
    Task<${M}?> UpdateAsync(int id, ${M} model);
    Task<bool> DeleteAsync(int id);
}
`;
}

export function renderService(cfg: ResourceConfig): string {
  const M = cfg.resourceName;
  const interfaceClause = cfg.useInterfaces ? ` : I${M}Service` : '';
  const repoType = cfg.useInterfaces
    ? `I${M}Repository`
    : `${M}Repository`;
  return `using System.Collections.Generic;
using System.Threading.Tasks;
using ${cfg.namespace}.Repositories;
using ${cfg.modelNamespace};

namespace ${cfg.namespace}.Services;

public class ${M}Service${interfaceClause}
{
    private readonly ${repoType} _repository;

    public ${M}Service(${repoType} repository)
    {
        _repository = repository;
    }

    public async Task<IEnumerable<${M}>> GetAllAsync() =>
        await _repository.GetAllAsync();

    public async Task<${M}?> GetByIdAsync(int id) =>
        await _repository.GetByIdAsync(id);

    public async Task<${M}> CreateAsync(${M} model) =>
        await _repository.AddAsync(model);

    public async Task<${M}?> UpdateAsync(int id, ${M} model)
    {
        var existing = await _repository.GetByIdAsync(id);
        if (existing is null)
            return null;

        model.Id = id;
        return await _repository.UpdateAsync(model);
    }

    public async Task<bool> DeleteAsync(int id) =>
        await _repository.DeleteAsync(id);
}
`;
}
```

**Step 4: Run to verify pass**

Run: `npx mocha "out/test/unit/templates.test.js"`
Expected: PASS — all passing.

**Step 5: Commit**

```bash
git add src/scaffold/templates/service.ts src/test/unit/templates.test.ts && git commit -m "feat: add service templates"
```

---

### Task 8: Repository templates (interface + impl)

**Objective:** Render the repository interface and a stub implementation whose CRUD methods `throw new NotImplementedException();`.

**Files:**
- Create: `src/scaffold/templates/repository.ts`
- Modify: `src/test/unit/templates.test.ts` (append describe block)

**Step 1: Append failing tests**

```typescript
import { renderRepository, renderRepositoryInterface } from '../../scaffold/templates/repository';

describe('renderRepositoryInterface', () => {
  it('declares the data-access contract', () => {
    const out = renderRepositoryInterface(base);
    assert.match(out, /public interface IProductRepository/);
    assert.ok(out.includes('AddAsync'));
  });
});

describe('renderRepository', () => {
  it('throws NotImplementedException in every CRUD method', () => {
    const out = renderRepository(base);
    assert.match(out, /public class ProductRepository : IProductRepository/);
    const throwCount = (out.match(/throw new NotImplementedException\(\);/g) ?? []).length;
    assert.strictEqual(throwCount, 5);
  });
  it('omits interface when useInterfaces=false', () => {
    const out = renderRepository({ ...base, useInterfaces: false });
    assert.doesNotMatch(out, /: IProductRepository/);
  });
});
```

**Step 2: Run to verify failure**

Run: `npx mocha "out/test/unit/templates.test.js"`
Expected: FAIL — module not found.

**Step 3: Write implementation**

```typescript
import { ResourceConfig } from '../types';

export function renderRepositoryInterface(cfg: ResourceConfig): string {
  const M = cfg.resourceName;
  return `using System.Collections.Generic;
using System.Threading.Tasks;
using ${cfg.modelNamespace};

namespace ${cfg.namespace}.Repositories;

public interface I${M}Repository
{
    Task<IEnumerable<${M}>> GetAllAsync();
    Task<${M}?> GetByIdAsync(int id);
    Task<${M}> AddAsync(${M} model);
    Task<${M}?> UpdateAsync(${M} model);
    Task<bool> DeleteAsync(int id);
}
`;
}

export function renderRepository(cfg: ResourceConfig): string {
  const M = cfg.resourceName;
  const interfaceClause = cfg.useInterfaces ? ` : I${M}Repository` : '';
  return `using System.Collections.Generic;
using System.Threading.Tasks;
using ${cfg.modelNamespace};

namespace ${cfg.namespace}.Repositories;

/// <summary>
/// ${cfg.useInterfaces ? `Implementation of <see cref="I${M}Repository"/>` : `${M}Repository`}.
/// Every method throws <see cref="NotImplementedException"/> until the developer provides a
/// real data-access implementation (e.g. EF Core or Dapper).
/// </summary>
public class ${M}Repository${interfaceClause}
{
    public Task<IEnumerable<${M}>> GetAllAsync()
    {
        throw new NotImplementedException();
    }

    public Task<${M}?> GetByIdAsync(int id)
    {
        throw new NotImplementedException();
    }

    public Task<${M}> AddAsync(${M} model)
    {
        throw new NotImplementedException();
    }

    public Task<${M}?> UpdateAsync(${M} model)
    {
        throw new NotImplementedException();
    }

    public Task<bool> DeleteAsync(int id)
    {
        throw new NotImplementedException();
    }
}
`;
}
```

**Step 4: Run to verify pass**

Run: `npx mocha "out/test/unit/templates.test.js"`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/scaffold/templates/repository.ts src/test/unit/templates.test.ts && git commit -m "feat: add repository templates"
```

---

### Task 9: Model template

**Objective:** Render a minimal model stub (used only when the model does not already exist).

**Files:**
- Create: `src/scaffold/templates/model.ts`
- Modify: `src/test/unit/templates.test.ts` (append describe block)

**Step 1: Append failing test**

```typescript
import { renderModel } from '../../scaffold/templates/model';

describe('renderModel', () => {
  it('renders a minimal model with int Id and Name', () => {
    const out = renderModel(base);
    assert.match(out, /namespace MyApp.Api.Models/);
    assert.match(out, /public class Product/);
    assert.match(out, /public int Id \{ get; set; \}/);
  });
});
```

**Step 2: Run to verify failure**

Run: `npx mocha "out/test/unit/templates.test.js"`
Expected: FAIL.

**Step 3: Write implementation**

```typescript
import { ResourceConfig } from '../types';

export function renderModel(cfg: ResourceConfig): string {
  return `namespace ${cfg.namespace}.Models;

public class ${cfg.resourceName}
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
}
`;
}
```

**Step 4: Run to verify pass**

Run: `npx mocha "out/test/unit/templates.test.js"`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/scaffold/templates/model.ts src/test/unit/templates.test.ts && git commit -m "feat: add model template"
```

---

### Task 10: Scaffold planner (compose files from config)

**Objective:** Turn a `ResourceConfig` into an ordered `ScaffoldFile[]`, applying folder-name settings and the interface flag.

**Files:**
- Create: `src/scaffold/scaffoldPlanner.ts`
- Modify: `src/test/unit/templates.test.ts` — or better, Create: `src/test/unit/planner.test.ts`

**Step 1: Write failing test (`planner.test.ts`)**

```typescript
import * as assert from 'assert';
import { buildScaffoldPlan } from '../../scaffold/scaffoldPlanner';
import { ResourceConfig } from '../../scaffold/types';

const config: ResourceConfig = {
  resourceName: 'Product',
  pluralName: 'Products',
  namespace: 'MyApp.Api',
  modelNamespace: 'MyApp.Api.Models',
  useInterfaces: true,
  modelFound: false,
};

const folders = {
  controllers: 'controllers',
  services: 'services',
  repositories: 'repositories',
  models: 'models',
};

describe('buildScaffoldPlan', () => {
  it('generates all six files with interfaces and a model', () => {
    const files = buildScaffoldPlan(config, folders);
    const paths = files.map((f) => f.relativePath).sort();
    assert.deepStrictEqual(paths, [
      'controllers/ProductsController.cs',
      'models/Product.cs',
      'repositories/IProductRepository.cs',
      'repositories/ProductRepository.cs',
      'services/IProductService.cs',
      'services/ProductService.cs',
    ]);
  });
  it('omits interfaces when useInterfaces=false', () => {
    const files = buildScaffoldPlan({ ...config, useInterfaces: false }, folders);
    const paths = files.map((f) => f.relativePath);
    assert.ok(!paths.some((p) => p.includes('IProduct')));
    assert.strictEqual(paths.length, 4);
  });
  it('skips the model when modelFound=true', () => {
    const files = buildScaffoldPlan({ ...config, modelFound: true }, folders);
    assert.ok(!files.some((f) => f.relativePath.includes('models/')));
  });
});
```

**Step 2: Run to verify failure**

Run: `npm run compile && npx mocha "out/test/unit/planner.test.js"`
Expected: FAIL.

**Step 3: Write implementation**

```typescript
import { ResourceConfig, ScaffoldFile } from './types';
import { renderController } from './templates/controller';
import { renderService, renderServiceInterface } from './templates/service';
import { renderRepository, renderRepositoryInterface } from './templates/repository';
import { renderModel } from './templates/model';

export interface FolderNames {
  controllers: string;
  services: string;
  repositories: string;
  models: string;
}

export function buildScaffoldPlan(
  cfg: ResourceConfig,
  folders: FolderNames
): ScaffoldFile[] {
  const files: ScaffoldFile[] = [];
  const { resourceName: M, pluralName: P } = cfg;

  if (!cfg.modelFound) {
    files.push({
      relativePath: `${folders.models}/${M}.cs`,
      content: renderModel(cfg),
    });
  }

  if (cfg.useInterfaces) {
    files.push({
      relativePath: `${folders.repositories}/I${M}Repository.cs`,
      content: renderRepositoryInterface(cfg),
    });
  }
  files.push({
    relativePath: `${folders.repositories}/${M}Repository.cs`,
    content: renderRepository(cfg),
  });

  if (cfg.useInterfaces) {
    files.push({
      relativePath: `${folders.services}/I${M}Service.cs`,
      content: renderServiceInterface(cfg),
    });
  }
  files.push({
    relativePath: `${folders.services}/${M}Service.cs`,
    content: renderService(cfg),
  });

  files.push({
    relativePath: `${folders.controllers}/${P}Controller.cs`,
    content: renderController(cfg),
  });

  return files;
}
```

**Step 4: Run to verify pass**

Run: `npx mocha "out/test/unit/planner.test.js"`
Expected: PASS — 3 passing.

**Step 5: Commit**

```bash
git add src/scaffold/scaffoldPlanner.ts src/test/unit/planner.test.ts && git commit -m "feat: add scaffold planner"
```

---

## Phase 2 — VS Code Integration

> These modules import `vscode` and are exercised by the integration test (Task 16), not the unit suite.

### Task 11: Namespace detector

**Objective:** Resolve the root namespace from settings → `<RootNamespace>` → `<AssemblyName>` → workspace folder name.

**Files:**
- Create: `src/scaffold/namespaceDetector.ts`

**Step 1: Write implementation**

```typescript
import * as vscode from 'vscode';

export async function detectRootNamespace(): Promise<string> {
  const configured = vscode.workspace
    .getConfiguration('dotnetApiScaffold')
    .get<string>('rootNamespace', '');
  if (configured) {
    return configured;
  }

  const csprojFiles = await vscode.workspace.findFiles('**/*.csproj', '**/node_modules/**');
  const fallback = vscode.workspace.workspaceFolders?.[0]?.name ?? 'MyApp';

  if (csprojFiles.length === 0) {
    return fallback;
  }

  const csproj = csprojFiles[0]; // note: multi-project → quick pick (see Task 13)
  const bytes = await vscode.workspace.fs.readFile(csproj);
  const text = Buffer.from(bytes).toString('utf8');
  const rootNs = /<RootNamespace>(.*?)<\/RootNamespace>/.exec(text)?.[1]?.trim();
  const assemblyName = /<AssemblyName>(.*?)<\/AssemblyName>/.exec(text)?.[1]?.trim();
  return rootNs ?? assemblyName ?? fallback;
}
```

**Step 2: Compile**

Run: `npm run compile`
Expected: exit 0.

**Step 3: Commit**

```bash
git add src/scaffold/namespaceDetector.ts && git commit -m "feat: add namespace detection"
```

---

### Task 12: Model locator

**Objective:** Search `**/*.cs` for an existing model class; return `ModelInfo` (found flag, namespace, path, properties).

**Files:**
- Create: `src/scaffold/modelLocator.ts`

**Step 1: Write implementation**

```typescript
import * as vscode from 'vscode';
import { ModelInfo } from './types';
import { findClass, parseProperties } from './modelParsing';

const NAMESPACE_RE = /namespace\s+([\w\.]+)/;

export async function locateModel(resourceName: string): Promise<ModelInfo> {
  const csFiles = await vscode.workspace.findFiles('**/*.cs', '**/node_modules/**');
  for (const file of csFiles) {
    const bytes = await vscode.workspace.fs.readFile(file);
    const text = Buffer.from(bytes).toString('utf8');
    if (findClass(text, resourceName)) {
      const ns = NAMESPACE_RE.exec(text)?.[1];
      return {
        found: true,
        namespace: ns,
        filePath: file.fsPath,
        properties: parseProperties(text),
      };
    }
  }
  return { found: false, properties: [] };
}
```

**Step 2: Compile**

Run: `npm run compile`
Expected: exit 0.

**Step 3: Commit**

```bash
git add src/scaffold/modelLocator.ts && git commit -m "feat: add model locator"
```

---

### Task 13: File writer + project-folder selection

**Objective:** Write generated files under the correct project folder; when multiple `.csproj` exist, prompt the user to pick the target project.

**Files:**
- Create: `src/scaffold/fileWriter.ts`

**Step 1: Write implementation**

```typescript
import * as vscode from 'vscode';
import { ScaffoldFile } from './types';

async function pickProjectFolder(): Promise<vscode.Uri> {
  const csprojFiles = await vscode.workspace.findFiles('**/*.csproj', '**/node_modules/**');
  if (csprojFiles.length <= 1) {
    return vscode.workspace.workspaceFolders?.[0]?.uri as vscode.Uri;
  }
  const choice = await vscode.window.showQuickPick(
    csprojFiles.map((f) => ({
      label: vscode.workspace.asRelativePath(f, false),
      uri: vscode.Uri.joinPath(f, '..'),
    })),
    { title: 'Select target project', placeHolder: 'Multiple .csproj found' }
  );
  if (!choice) {
    throw new Error('Project selection cancelled.');
  }
  return choice.uri;
}

export async function writeScaffoldFiles(files: ScaffoldFile[]): Promise<string[]> {
  const base = await pickProjectFolder();
  const created: string[] = [];
  for (const file of files) {
    const fileUri = vscode.Uri.joinPath(base, file.relativePath);
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(fileUri, '..'));
    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(file.content, 'utf8'));
    created.push(fileUri.fsPath);
  }
  return created;
}
```

**Step 2: Compile**

Run: `npm run compile`
Expected: exit 0.

**Step 3: Commit**

```bash
git add src/scaffold/fileWriter.ts && git commit -m "feat: add file writer with project selection"
```

---

### Task 14: Command orchestration + extension entry point

**Objective:** Wire the command flow: interfaces choice → model-name input → namespace detection → model check ("signal to create") → plan → write → open controller.

**Files:**
- Create: `src/commands/generateResource.ts`
- Create: `src/extension.ts`

**Step 1: Write `src/commands/generateResource.ts`**

```typescript
import * as vscode from 'vscode';
import { toPascalCase, pluralize } from '../scaffold/naming';
import { detectRootNamespace } from '../scaffold/namespaceDetector';
import { locateModel } from '../scaffold/modelLocator';
import { buildScaffoldPlan } from '../scaffold/scaffoldPlanner';
import { writeScaffoldFiles } from '../scaffold/fileWriter';
import { ResourceConfig } from '../scaffold/types';

function validateResourceName(value: string): string | undefined {
  if (!value.trim()) {
    return 'Resource name is required.';
  }
  if (/^\d/.test(value)) {
    return 'Resource name must not start with a digit.';
  }
  return undefined;
}

function readFolders() {
  const c = vscode.workspace.getConfiguration('dotnetApiScaffold');
  return {
    controllers: c.get<string>('folders.controllers', 'controllers'),
    services: c.get<string>('folders.services', 'services'),
    repositories: c.get<string>('folders.repositories', 'repositories'),
    models: c.get<string>('folders.models', 'models'),
  };
}

export async function generateResource(): Promise<void> {
  const defaultInterfaces = vscode.workspace
    .getConfiguration('dotnetApiScaffold')
    .get<boolean>('defaultWithInterfaces', true);
  const interfaceChoice = await vscode.window.showQuickPick(
    ['With interfaces', 'Without interfaces'],
    { title: 'Interfaces', placeHolder: 'Generate interfaces?' }
  );
  if (!interfaceChoice) {
    return;
  }
  const useInterfaces = interfaceChoice.startsWith('With');

  const raw = await vscode.window.showInputBox({
    title: 'Generate .NET API Resource',
    prompt: 'Enter the model name (e.g. "Product")',
    validateInput: validateResourceName,
    ignoreFocusOut: true,
  });
  if (!raw) {
    return;
  }
  const resourceName = toPascalCase(raw);

  const namespace = await detectRootNamespace();
  const modelInfo = await locateModel(resourceName);

  let modelFound = modelInfo.found;
  if (!modelFound) {
    const action = await vscode.window.showWarningMessage(
      `Model "${resourceName}" was not found in the workspace. Create a stub model now?`,
      'Create model',
      'Cancel'
    );
    if (action !== 'Create model') {
      return;
    }
    // modelFound stays false → planner will emit the stub model.
  }

  const config: ResourceConfig = {
    resourceName,
    pluralName: pluralize(resourceName),
    namespace,
    modelNamespace: modelInfo.namespace ?? `${namespace}.Models`,
    useInterfaces,
    modelFound,
  };

  const files = buildScaffoldPlan(config, readFolders());
  const created = await writeScaffoldFiles(files);

  if (created.length === 0) {
    return;
  }
  const controller = created.find((p) => p.endsWith('Controller.cs'));
  await vscode.window.showInformationMessage(
    `Generated ${created.length} file(s) for "${resourceName}".`
  );
  if (controller) {
    const doc = await vscode.workspace.openTextDocument(controller);
    await vscode.window.showTextDocument(doc);
  }
}
```

**Step 2: Write `src/extension.ts`**

```typescript
import * as vscode from 'vscode';
import { generateResource } from './commands/generateResource';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('dotnetApiScaffold.generateResource', generateResource)
  );
}

export function deactivate(): void {}
```

**Step 3: Compile**

Run: `npm run compile`
Expected: exit 0.

**Step 4: Commit**

```bash
git add src/commands/generateResource.ts src/extension.ts && git commit -m "feat: wire command orchestration and extension entry point"
```

---

### Task 15: Dependency-injection registration helper

**Objective:** After generation, offer to insert `AddScoped` registrations into `Program.cs` (best-practice DI wiring).

**Files:**
- Create: `src/scaffold/diRegistrar.ts`

**Step 1: Write implementation**

```typescript
import * as vscode from 'vscode';
import { ResourceConfig } from './types';

export async function offerRegisterDependencies(cfg: ResourceConfig): Promise<void> {
  const programFiles = await vscode.workspace.findFiles('**/Program.cs', '**/node_modules/**');
  if (programFiles.length === 0) {
    vscode.window.showWarningMessage(
      'No Program.cs found. Register services manually.'
    );
    return;
  }

  const doIt = await vscode.window.showInformationMessage(
    'Register generated services in Program.cs?',
    'Register',
    'Skip'
  );
  if (doIt !== 'Register') {
    return;
  }

  const program = programFiles[0];
  const bytes = await vscode.workspace.fs.readFile(program);
  let text = Buffer.from(bytes).toString('utf8');

  const { resourceName: M } = cfg;
  const lines = cfg.useInterfaces
    ? [
        `builder.Services.AddScoped<I${M}Repository, ${M}Repository>();`,
        `builder.Services.AddScoped<I${M}Service, ${M}Service>();`,
      ]
    : [
        `builder.Services.AddScoped<${M}Repository>();`,
        `builder.Services.AddScoped<${M}Service>();`,
      ];

  const injection = '\n' + lines.map((l) => '    ' + l).join('\n');
  const anchor = /(builder\.Build\(\)|app\.Run\(\))/;
  if (anchor.test(text)) {
    text = text.replace(anchor, injection + '\n\n$1');
  } else {
    text += injection;
  }

  await vscode.workspace.fs.writeFile(program, Buffer.from(text, 'utf8'));
  vscode.window.showInformationMessage('Registered services in Program.cs.');
}
```

**Step 2: Wire into the command** — in `generateResource.ts`, after the success message, add:

```typescript
await offerRegisterDependencies(config);
```

**Step 3: Compile + commit**

Run: `npm run compile`

```bash
git add src/scaffold/diRegistrar.ts src/commands/generateResource.ts && git commit -m "feat: add DI registration helper"
```

---

## Phase 3 — Tests, Docs, Packaging

### Task 16: Integration test (real VS Code)

**Objective:** Prove the extension activates, the command is registered, and the full planner+writer path produces files in a temp workspace.

**Files:**
- Create: `src/test/runTest.ts`
- Create: `src/test/suite/index.ts`
- Create: `src/test/suite/extension.test.ts`

**Step 1: Write `src/test/runTest.ts`**

```typescript
import * as path from 'path';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
  try {
    const extensionDevelopmentPath = path.resolve(__dirname, '../../');
    const extensionTestsPath = path.resolve(__dirname, './suite/index');
    await runTests({ extensionDevelopmentPath, extensionTestsPath });
  } catch (err) {
    console.error('Failed to run tests', err);
    process.exit(1);
  }
}

void main();
```

**Step 2: Write `src/test/suite/index.ts`**

```typescript
import * as path from 'path';
import * as Mocha from 'mocha';
import * as glob from 'glob';

export function run(): Promise<void> {
  const mocha = new Mocha({ ui: 'tdd', color: true });
  const testsRoot = path.resolve(__dirname);
  return new Promise((resolve, reject) => {
    glob('**/*.test.js', { cwd: testsRoot }, (err, files) => {
      if (err) {
        return reject(err);
      }
      for (const f of files) {
        mocha.addFile(path.resolve(testsRoot, f));
      }
      try {
        mocha.run((failures) => (failures > 0 ? reject(new Error(`${failures} failed`)) : resolve()));
      } catch (e) {
        reject(e);
      }
    });
  });
}
```

**Step 3: Write `src/test/suite/extension.test.ts`**

```typescript
import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Extension Test Suite', () => {
  test('extension activates and registers the command', async () => {
    const ext = vscode.extensions.getExtension('your-publisher.dotnet-api-scaffold');
    assert.ok(ext, 'extension not found');
    await ext.activate();
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('dotnetApiScaffold.generateResource'));
  });
});
```

> Note: replace `your-publisher` with the actual publisher in `package.json`. Add `glob` + `@types/glob` to `devDependencies`.

**Step 4: Add `glob` deps and run**

```bash
npm install --save-dev glob @types/glob
npm run test:integration
```
Expected: VS Code launches, suite runs, `1 passing` (first run downloads VS Code — can take a few minutes).

**Step 5: Commit**

```bash
git add src/test package.json && git commit -m "test: add integration test harness"
```

---

### Task 17: Manual verification (F5)

**Objective:** Exercise the extension end-to-end by hand in a scratch .NET project.

**Step 1: Create a scratch API project**

```bash
mkdir -p /tmp/scaffold-e2e && cd /tmp/scaffold-e2e
dotnet new webapi -n Demo.Api -o Demo.Api
```

**Step 2: Open `Demo.Api` in VS Code, press F5 on the extension workspace**, then run the command "Generate .NET API Resource".

**Step 3: Verify the happy path**
- Enter `Product`.
- Choose "With interfaces".
- Because no `Product` model exists, a warning appears → click "Create model".
- Confirm six files generated: `models/Product.cs`, `repositories/IProductRepository.cs`, `repositories/ProductRepository.cs`, `services/IProductService.cs`, `services/ProductService.cs`, `controllers/ProductsController.cs`.
- Confirm the DI prompt inserts two `AddScoped` lines into `Program.cs`.

**Step 4: Verify the "signal" path** — run again for `Product` (now the model exists), confirm no model is regenerated and no warning appears.

**Step 5: Verify compilation**

```bash
cd /tmp/scaffold-e2e/Demo.Api && dotnet build
```
Expected: `Build succeeded. 0 Error(s)`.

**Step 6: Verify "without interfaces"** — generate `Category` without interfaces, confirm 4 files (no `I*` files) and `dotnet build` still succeeds.

---

### Task 18: README, CHANGELOG, packaging

**Objective:** Document usage and produce a shippable `.vsix`.

**Files:**
- Create: `README.md`
- Create: `CHANGELOG.md`

**Step 1: Write `README.md`** — include features, the command, the interface option, model detection behavior, configuration keys, and a generated-file example.

**Step 2: Write `CHANGELOG.md`** — "0.1.0 — Initial release".

**Step 3: Package**

```bash
npx vsce package
```
Expected: `dotnet-api-scaffold-0.1.0.vsix` produced.

**Step 4: Commit**

```bash
git add README.md CHANGELOG.md && git commit -m "docs: add README and CHANGELOG"
```

---

## Files Likely to Change (summary)

| File | Role |
|------|------|
| `package.json` | manifest: command, menu, config, scripts |
| `src/extension.ts` | activation + command registration |
| `src/commands/generateResource.ts` | prompt/flow orchestration |
| `src/scaffold/naming.ts` | PascalCase + pluralize (unit-tested) |
| `src/scaffold/modelParsing.ts` | C# property/class parsing (unit-tested) |
| `src/scaffold/templates/*.ts` | C# templates (unit-tested) |
| `src/scaffold/scaffoldPlanner.ts` | config → file list (unit-tested) |
| `src/scaffold/modelLocator.ts` | find existing model |
| `src/scaffold/namespaceDetector.ts` | resolve root namespace |
| `src/scaffold/fileWriter.ts` | write files, pick project |
| `src/scaffold/diRegistrar.ts` | insert DI registrations |
| `src/test/unit/*.test.ts` | mocha unit tests (fast TDD loop) |
| `src/test/suite/*` + `runTest.ts` | VS Code integration test |

## Tests / Validation

- `npm run compile` — type-check + emit (every task).
- `npm run test:unit` — pure-logic unit tests (naming, parsing, templates, planner).
- `npm run test:integration` — real VS Code activation + command registration.
- Manual F5 flow + `dotnet build` on a scratch project (Task 17).

## Risks, Tradeoffs, Open Questions

1. **Persistence strategy (resolved).** Repository methods are generated as stubs that `throw new NotImplementedException();` — the developer fills in the real data-access body (EF Core, Dapper, etc.). The code compiles cleanly but the endpoints will not function until the repository is implemented; the `throw` pinpoints exactly where work is needed.
2. **Model key is `int Id`.** The controller uses `CreatedAtAction(..., created.Id)` and the repository keys on `int`. Guid/string-keyed entities would need a key-type setting. Flagged as a known limitation.
3. **DTOs not generated.** The basic CRUD binds the entity directly from the request body. Best-practice REST would use `ProductCreateDto`/`ProductUpdateDto`. Deliberately deferred to keep the scaffold "basic" — listed as a natural next iteration.
4. **Overwrite behavior.** The writer overwrites existing files silently. Should be changed to "skip + confirm" if the user regenerates a resource.
5. **Multi-project workspaces.** Only the first `.csproj` is used for namespace detection; the file writer prompts for the target project. Namespace + project selection should be unified into one prompt.
6. **`publisher` placeholder.** `package.json` needs a real publisher ID before `vsce publish` (only affects publishing, not local dev/F5).
7. **Multi-line/initialized C# properties** (e.g. `public string Name { get; set; } = "";`) are not parsed by the property regex — acceptable since properties aren't used for codegen in the basic version.

---

## Execution Handoff

Plan complete. Recommended next step: implement task-by-task via **subagent-driven-development** (fresh subagent per task, two-stage review: spec compliance then code quality), or I can implement it directly with the TDD loop above. Shall I proceed, and if so, which approach do you prefer?
