import * as vscode from 'vscode';
import { ModelInfo } from './types';
import { findClass, parseProperties } from './modelParsing';

const NAMESPACE_RE = /namespace\s+([\w\.]+)/;

export async function locateModel(resourceName: string): Promise<ModelInfo> {
  const csFiles = await vscode.workspace.findFiles('**/*.cs', '**/node_modules/**');
  for (const file of csFiles) {
    const bytes = await vscode.workspace.fs.readFile(file);
    const text = Buffer.from(bytes).toString('utf8');
    if (findClass(text, resourceName)) {
      const ns = NAMESPACE_RE.exec(text)?.[1];
      return {
        found: true,
        namespace: ns,
        filePath: file.fsPath,
        properties: parseProperties(text),
      };
    }
  }
  return { found: false, properties: [] };
}
