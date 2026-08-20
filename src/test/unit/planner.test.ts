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
