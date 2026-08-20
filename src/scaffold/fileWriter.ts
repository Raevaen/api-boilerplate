import * as vscode from 'vscode';
import { ScaffoldFile } from './types';

function parentOf(uri: vscode.Uri): vscode.Uri {
  const idx = uri.path.lastIndexOf('/');
  return uri.with({ path: idx >= 0 ? uri.path.slice(0, idx) : uri.path });
}

async function pickProjectFolder(): Promise<vscode.Uri> {
  const csprojFiles = await vscode.workspace.findFiles('**/*.csproj', '**/node_modules/**');
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!workspaceRoot) {
    throw new Error('No workspace folder open.');
  }

  if (csprojFiles.length === 0) {
    return workspaceRoot;
  }

  if (csprojFiles.length === 1) {
    return parentOf(csprojFiles[0]);
  }

  const choice = await vscode.window.showQuickPick(
    csprojFiles.map((f) => ({
      label: vscode.workspace.asRelativePath(f, false),
      uri: parentOf(f),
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
    await vscode.workspace.fs.createDirectory(parentOf(fileUri));
    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(file.content, 'utf8'));
    created.push(fileUri.fsPath);
  }
  return created;
}
