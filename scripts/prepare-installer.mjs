import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('build', { recursive: true });
for (const name of ['installer.nsh', 'installerSidebar.bmp', 'installerHeader.bmp', 'icon.ico'])
  await copyFile('packaging/' + name, 'build/' + name);
console.log('Branded Windows installer resources prepared.');
