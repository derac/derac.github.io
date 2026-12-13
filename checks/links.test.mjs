import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const root = new URL('../',import.meta.url);
const pages = ['index.html','assets/static.html','mtgindex/index.html','visual-art/index.html',
  'cell/index.html','cell/studio.html','loom/index.html','data-viz/index.html'];
for(const name of pages) {
  test('local links and resources in '+name,async () => {
    const page = new URL(name,root);
    const html = await readFile(page,'utf8');
    for (const [,path] of html.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)) {
      if (/^(?:[a-z]+:|\/\/|#)/i.test(path)) continue;
      const resource = path.startsWith('/') ? new URL(path.slice(1),root) : new URL(path,page);
      const item = await stat(resource);
      if (item.isDirectory()) {
        if (!resource.pathname.endsWith('/')) resource.pathname += '/';
        assert.ok((await stat(new URL('index.html',resource))).isFile(),path);
      } else assert.ok(item.isFile(),path);
    }
  });
}
