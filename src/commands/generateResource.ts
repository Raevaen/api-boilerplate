import * as vscode from 'vscode';
import { toPascalCase, pluralize } from '../scaffold/naming';
import { detectRootNamespace } from '../scaffold/namespaceDetector';
import { locateModel } from '../scaffold/modelLocator';
import { buildScaffoldPlan } from '../scaffold/scaffoldPlanner';
import { writeScaffoldFiles } from '../scaffold/fileWriter';
import { offerRegisterDependencies } from '../scaffold/diRegistration';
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
    controllers: c.get<string>('folders.controllers', 'Controllers'),
    services: c.get<string>('folders.services', 'Services'),
    repositories: c.get<string>('folders.repositories', 'Repositories'),
    models: c.get<string>('folders.models', 'Models'),
  };
}

export async function generateResource(): Promise<void> {
  const defaultInterfaces = vscode.workspace
    .getConfiguration('dotnetApiScaffold')
    .get<boolean>('defaultWithInterfaces', true);
  const options = defaultInterfaces
    ? ['With interfaces', 'Without interfaces']
    : ['Without interfaces', 'With interfaces'];
  const interfaceChoice = await vscode.window.showQuickPick(options, {
    title: 'Interfaces',
    placeHolder: 'Generate interfaces?',
  });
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

  await offerRegisterDependencies(config);
}
