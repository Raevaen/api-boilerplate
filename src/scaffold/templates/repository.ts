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
