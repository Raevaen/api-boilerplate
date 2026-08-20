import * as assert from 'assert';
import { renderController } from '../../scaffold/templates/controller';
import { renderService, renderServiceInterface } from '../../scaffold/templates/service';
import { renderRepository, renderRepositoryInterface } from '../../scaffold/templates/repository';
import { renderModel } from '../../scaffold/templates/model';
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

describe('renderModel', () => {
  it('renders a minimal model with int Id and Name', () => {
    const out = renderModel(base);
    assert.match(out, /namespace MyApp.Api.Models/);
    assert.match(out, /public class Product/);
    assert.match(out, /public int Id \{ get; set; \}/);
  });
});
