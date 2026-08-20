import * as assert from 'assert';
import { parseProperties, findClass } from '../../scaffold/modelParsing';

const SAMPLE = `
namespace MyApp.Api.Models;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public DateTime CreatedAt { get; set; }
}
`;

describe('parseProperties', () => {
  it('extracts type and name for simple auto-properties', () => {
    const props = parseProperties(SAMPLE);
    assert.deepStrictEqual(props, [
      { type: 'int', name: 'Id' },
      { type: 'string', name: 'Name' },
      { type: 'decimal', name: 'Price' },
      { type: 'DateTime', name: 'CreatedAt' },
    ]);
  });
  it('returns empty for no properties', () => {
    assert.deepStrictEqual(parseProperties('class Empty { }'), []);
  });
  it('handles generic collection types', () => {
    const props = parseProperties('public List<string> Tags { get; set; }');
    assert.deepStrictEqual(props, [{ type: 'List<string>', name: 'Tags' }]);
  });
});

describe('findClass', () => {
  it('finds a class by name', () => {
    assert.strictEqual(findClass(SAMPLE, 'Product'), true);
    assert.strictEqual(findClass(SAMPLE, 'Missing'), false);
  });
});
