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
