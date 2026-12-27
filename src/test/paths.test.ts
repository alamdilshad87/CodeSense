import { strict as assert } from 'assert';
import * as path from 'path';
import { test } from 'node:test';
import { isIndexable, resolveImport } from '../analysis/paths';

const root = path.resolve('/project');
const at = (...p: string[]) => path.join(root, ...p);
const resolver = (...files: string[]) => {
  const known = new Set(files);
  return (from: string, spec: string) => resolveImport(from, spec, f => known.has(f));
};

test('resolves plain and explicit file imports', () => {
  const r = resolver(at('a.ts'), at('b.tsx'), at('types.d.ts'));
  assert.equal(r(at('main.ts'), './a'), at('a.ts'));
  assert.equal(r(at('main.ts'), './b'), at('b.tsx'));
  assert.equal(r(at('main.ts'), './types'), at('types.d.ts'));
  assert.equal(r(at('main.ts'), './missing'), undefined);
});

test('resolves folder imports to their index file', () => {
  const r = resolver(at('utils', 'index.ts'), at('index.js'));
  assert.equal(r(at('main.ts'), './utils'), at('utils', 'index.ts'));
  assert.equal(r(at('utils', 'x.ts'), '.'), at('utils', 'index.ts'));
  assert.equal(r(at('utils', 'x.ts'), '..'), at('index.js'));
});

test('maps JavaScript specifiers to their TypeScript sources', () => {
  const r = resolver(at('a.ts'), at('b.tsx'), at('c.mts'), at('d.cts'));
  assert.equal(r(at('main.ts'), './a.js'), at('a.ts'));
  assert.equal(r(at('main.ts'), './b.jsx'), at('b.tsx'));
  assert.equal(r(at('main.ts'), './c.mjs'), at('c.mts'));
  assert.equal(r(at('main.ts'), './d.cjs'), at('d.cts'));
});

test('prefers the exact file over its TypeScript counterpart', () => {
  const r = resolver(at('a.js'), at('a.ts'));
  assert.equal(r(at('main.ts'), './a.js'), at('a.js'));
});

test('indexes source files only, outside generated folders', () => {
  assert.ok(isIndexable('src/a.ts'));
  assert.ok(isIndexable('src\\a.mts'));
  assert.ok(isIndexable('out.ts'));
  assert.ok(!isIndexable('README.md'));
  assert.ok(!isIndexable('out/a.js'));
  assert.ok(!isIndexable('packages/x/node_modules/y/index.js'));
  assert.ok(!isIndexable(path.resolve('/elsewhere/a.ts')));
});
