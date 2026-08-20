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
