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
