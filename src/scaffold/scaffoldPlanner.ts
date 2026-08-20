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
