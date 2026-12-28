import test from 'node:test';
import assert from 'node:assert/strict';
import { readPackages } from '../site/parse.js';

const read = (value, minimum) => Object.fromEntries(readPackages(JSON.stringify(value), new Map(Object.entries(minimum ?? {}))));

test('package.json: all dependency groups count as direct', () => {
  assert.deepEqual(read({ dependencies: { a: '1' }, devDependencies: { b: '^2' } }), { a: 'direct', b: 'direct' });
});
test('aliases use the real name, and non-npm sources are skipped', () => {
  assert.deepEqual(read({ dependencies: { x: 'npm:request@^2.0.0', xlsx: 'https://cdn.sheetjs.com/x.tgz' } }), { request: 'direct' });
});
test('lockfile v3 separates direct from indirect', () => {
  assert.deepEqual(read({ lockfileVersion: 3, packages: {
    '': { dependencies: { hbs: '^4' } },
    'node_modules/hbs': { version: '4.2.0' },
    'node_modules/a/node_modules/request': { version: '2.88.2' },
    'node_modules/xlsx': { version: '0.20.3', resolved: 'https://cdn.sheetjs.com/x.tgz' },
  } }), { hbs: 'direct', request: 'indirect' });
});
test('lockfile v1 walks nested dependencies', () => {
  assert.deepEqual(read({ lockfileVersion: 1, dependencies: { x: { version: '1.0.0', dependencies: { xmldom: { version: '0.6.0' } } } } }), { x: 'unknown', xmldom: 'unknown' });
});
test('versions from before the vulnerability are not flagged', () => {
  const lock = v => ({ lockfileVersion: 1, dependencies: { '@actions/glob': { version: v } } });
  assert.deepEqual(read(lock('0.4.0'), { '@actions/glob': '0.5.0' }), {});
  assert.deepEqual(read(lock('0.5.0'), { '@actions/glob': '0.5.0' }), { '@actions/glob': 'unknown' });
});
test('broken input throws, odd values do not', () => {
  assert.throws(() => readPackages('{abc'));
  assert.throws(() => readPackages('[]'));
  assert.deepEqual(read({ dependencies: null, devDependencies: { a: null } }), { a: 'direct' });
});
