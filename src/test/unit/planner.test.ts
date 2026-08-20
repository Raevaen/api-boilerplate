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
  controllers: 'Controllers',
  services: 'Services',
  repositories: 'Repositories',
  models: 'Models',
};

describe('buildScaffoldPlan', () => {
  it('generates all six files with interfaces and a model', () => {
    const files = buildScaffoldPlan(config, folders);
    const paths = files.map((f) => f.relativePath).sort();
    assert.deepStrictEqual(paths, [
      'Controllers/ProductsController.cs',
      'Models/Product.cs',
      'Repositories/IProductRepository.cs',
      'Repositories/ProductRepository.cs',
      'Services/IProductService.cs',
      'Services/ProductService.cs',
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
    assert.ok(!files.some((f) => f.relativePath.includes('Models/')));
  });
});
