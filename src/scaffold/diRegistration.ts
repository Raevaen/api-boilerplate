import * as vscode from 'vscode';
import { ResourceConfig } from './types';

export async function offerRegisterDependencies(cfg: ResourceConfig): Promise<void> {
  const programFiles = await vscode.workspace.findFiles('**/Program.cs', '**/node_modules/**');
  if (programFiles.length === 0) {
    vscode.window.showWarningMessage(
      'No Program.cs found. Register services manually.'
    );
    return;
  }

  const doIt = await vscode.window.showInformationMessage(
    'Register generated services in Program.cs?',
    'Register',
    'Skip'
  );
  if (doIt !== 'Register') {
    return;
  }

  const program = programFiles[0];
  const bytes = await vscode.workspace.fs.readFile(program);
  let text = Buffer.from(bytes).toString('utf8');

  const { resourceName: M } = cfg;
  const lines = cfg.useInterfaces
    ? [
        `builder.Services.AddScoped<I${M}Repository, ${M}Repository>();`,
        `builder.Services.AddScoped<I${M}Service, ${M}Service>();`,
      ]
    : [
        `builder.Services.AddScoped<${M}Repository>();`,
        `builder.Services.AddScoped<${M}Service>();`,
      ];

  const injection = '\n' + lines.map((l) => '    ' + l).join('\n');
  const anchor = /(builder\.Build\(\)|app\.Run\(\))/;
  if (anchor.test(text)) {
    text = text.replace(anchor, injection + '\n\n$1');
  } else {
    text += injection;
  }

  await vscode.workspace.fs.writeFile(program, Buffer.from(text, 'utf8'));
  vscode.window.showInformationMessage('Registered services in Program.cs.');
}
