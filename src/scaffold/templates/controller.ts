import { ResourceConfig } from '../types';

export function renderController(cfg: ResourceConfig): string {
  const serviceType = cfg.useInterfaces
    ? `I${cfg.resourceName}Service`
    : `${cfg.resourceName}Service`;
  const M = cfg.resourceName;
  return `using Microsoft.AspNetCore.Mvc;
using System.Collections.Generic;
using System.Threading.Tasks;
using ${cfg.namespace}.Services;
using ${cfg.modelNamespace};

namespace ${cfg.namespace}.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ${cfg.pluralName}Controller : ControllerBase
{
    private readonly ${serviceType} _service;

    public ${cfg.pluralName}Controller(${serviceType} service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<${M}>>> GetAll()
    {
        var items = await _service.GetAllAsync();
        return Ok(items);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<${M}>> GetById(int id)
    {
        var item = await _service.GetByIdAsync(id);
        if (item is null)
            return NotFound();
        return Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<${M}>> Create(${M} model)
    {
        var created = await _service.CreateAsync(model);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ${M} model)
    {
        var updated = await _service.UpdateAsync(id, model);
        if (updated is null)
            return NotFound();
        return Ok(updated);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await _service.DeleteAsync(id);
        if (!deleted)
            return NotFound();
        return NoContent();
    }
}
`;
}
