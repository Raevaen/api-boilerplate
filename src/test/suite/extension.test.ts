import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Extension Test Suite', () => {
  test('extension activates and registers the command', async () => {
    const ext = vscode.extensions.getExtension('azraevaen.dotnet-api-scaffold');
    assert.ok(ext, 'extension not found');
    await ext.activate();
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('dotnetApiScaffold.generateResource'));
  });
});
