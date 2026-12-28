import test from 'node:test';
import assert from 'node:assert/strict';
import { isAffected, firstAffected } from '../scripts/affected.mjs';

const range = (...events) => [{ ranges: [{ type: 'SEMVER', events }] }];

test('open-ended range affects every version', () => {
  assert.equal(isAffected('0.18.5', range({ introduced: '0' })), true);
});
test('fixed version is not affected', () => {
  const r = range({ introduced: '3.7.0' }, { fixed: '4.17.19' });
  assert.equal(isAffected('4.17.18', r), true);
  assert.equal(isAffected('4.17.19', r), false);
  assert.equal(isAffected('3.6.0', r), false);
});
test('last_affected is inclusive', () => {
  const r = range({ introduced: '0' }, { last_affected: '2.0.1' });
  assert.equal(isAffected('2.0.1', r), true);
  assert.equal(isAffected('2.0.2', r), false);
});
test('a second introduced range is honoured', () => {
  const r = range({ introduced: '1.0.0' }, { fixed: '1.2.0' }, { introduced: '2.0.0' }, { fixed: '2.1.0' });
  assert.equal(isAffected('1.5.0', r), false);
  assert.equal(isAffected('2.0.5', r), true);
});
test('invalid semver only matches the explicit version list', () => {
  assert.equal(isAffected('3.10.0pr1', range({ introduced: '0' })), false);
  assert.equal(isAffected('3.10.0pr1', [{ versions: ['3.10.0pr1'] }]), true);
});
test('firstAffected finds the lowest introduced version', () => {
  assert.equal(firstAffected([range({ introduced: '4.0.0' }), range({ introduced: '3.7.0' })]), '3.7.0');
});
