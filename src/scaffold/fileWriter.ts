import * as vscode from 'vscode';
import { ScaffoldFile } from './types';

async function pickProjectFolder(): Promise<vscode.Uri> {
  const csprojFiles = await vscode.workspace.findFiles('**/*.csproj', '**/node_modules/**');
  if (csprojFiles.length <= 1) {
    return vscode.workspace.workspaceFolders?.[0]?.uri as vscode.Uri;
  }
  const choice = await vscode.window.showQuickPick(
    csprojFiles.map((f) => ({
      label: vscode.workspace.asRelativePath(f, false),
      uri: vscode.Uri.joinPath(f, '..'),
    })),
    { title: 'Select target project', placeHolder: 'Multiple .csproj found' }
  );
  if (!choice) {
    throw new Error('Project selection cancelled.');
  }
  return choice.uri;
}

export async function writeScaffoldFiles(files: ScaffoldFile[]): Promise<string[]> {
  const base = await pickProjectFolder();
  const created: string[] = [];
  for (const file of files) {
    const fileUri = vscode.Uri.joinPath(base, file.relativePath);
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(fileUri, '..'));
    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(file.content, 'utf8'));
    created.push(fileUri.fsPath);
  }
  return created;
}
