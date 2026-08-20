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
