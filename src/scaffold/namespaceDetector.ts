import * as vscode from 'vscode';

export async function detectRootNamespace(): Promise<string> {
  const configured = vscode.workspace
    .getConfiguration('dotnetApiScaffold')
    .get<string>('rootNamespace', '');
  if (configured) {
    return configured;
  }

  const csprojFiles = await vscode.workspace.findFiles('**/*.csproj', '**/node_modules/**');
  const fallback = vscode.workspace.workspaceFolders?.[0]?.name ?? 'MyApp';

  if (csprojFiles.length === 0) {
    return fallback;
  }

  const csproj = csprojFiles[0];
  const bytes = await vscode.workspace.fs.readFile(csproj);
  const text = Buffer.from(bytes).toString('utf8');
  const rootNs = /<RootNamespace>(.*?)<\/RootNamespace>/.exec(text)?.[1]?.trim();
  const assemblyName = /<AssemblyName>(.*?)<\/AssemblyName>/.exec(text)?.[1]?.trim();
  return rootNs ?? assemblyName ?? fallback;
}
