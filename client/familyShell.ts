import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

export function familyShell(): Plugin {
  return {
    name: 'family-offline-shell',
    apply: 'build',
    writeBundle(options, bundle) {
      const dir = options.dir!;
      const shell = new Set(['/', '/manifest.json', '/favicon.png', '/icons/icon-192.png',
        '/icons/icon-512.png','/icons/icon-maskable-192.png','/icons/icon-maskable-512.png']);
      function visit(file: string) {
        if (shell.has('/' + file)) return;
        shell.add('/' + file);
        const chunk = bundle[file];
        if (chunk?.type === 'chunk') {
          [...chunk.imports, ...chunk.dynamicImports, ...(chunk.viteMetadata?.importedCss || []),
            ...(chunk.viteMetadata?.importedAssets || [])].forEach(visit);
        }
      }
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk' && chunk.isEntry && chunk.name === 'index') visit(chunk.fileName);
        if (chunk.fileName.includes('plus-jakarta-sans') && chunk.fileName.endsWith('.woff2')) visit(chunk.fileName);
      }
      const worker = readFileSync(path.resolve(__dirname,'public/sw.js'),'utf8');
      const hash = createHash('sha256').update(worker);
      for (const file of shell) hash.update(readFileSync(path.join(dir,file === '/' ? 'index.html' : file)));
      const prefix = 'const shell = ' + JSON.stringify([...shell]) + ', revision = "' + hash.digest('hex').slice(0,16) + '";\n';
      writeFileSync(path.join(dir,'sw.js'), prefix + worker);
    }
  };
}
