import * as vscode from 'vscode';
import { generateResource } from './commands/generateResource';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('dotnetApiScaffold.generateResource', generateResource)
  );
}

export function deactivate(): void {}
