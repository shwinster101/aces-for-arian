import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { onRequestPost } from '../functions/api/write.js';
import { OPS_SEASON, OPS_STORAGE_KEY } from '../src/lib/schedule.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const archive = JSON.parse(read('../src/2026.json'));

test('the archived record contains only posted finals, including the actual title matches', () => {
  assert.equal(archive.matches.length, 83);
  assert.equal(new Set(archive.matches.map(m => m.id)).size, 83);
  assert.ok(archive.matches.every(m => m.status === 'final' && ['a', 'b'].includes(m.winner)));
  assert.equal(archive.matches.filter(m => !m.score).length, 29);
  for (const [event, num, winner, field] of [
    ['Singles', '59', "Andy Y. '31", 27],
    ['Doubles', '15', "Andy Y. '31 & Greyson", 19],
  ]) {
    const final = archive.matches.find(m => m.event === event && m.num === num);
    assert.equal(final[final.winner], winner);
    assert.equal(archive.seeds.filter(s => s.type === event).length, field);
  }
  assert.equal(archive.aces, 48);
  assert.equal(archive.announcements.length, 6);
});

test('2026 uses the original desk keys, later seasons get separate private tabs', () => {
  const script = vm.createContext({});
  vm.runInContext(read('../apps-script/ops-write-back.js'), script);
  assert.equal(script.OPS_SEASON, OPS_SEASON);
  assert.equal(OPS_STORAGE_KEY, OPS_SEASON === '2026' ? 'a4a-ops-v1' : 'a4a-ops-v1-' + OPS_SEASON);
  for (const table of ['OpsDesk', 'OpsWalkups', 'OpsDraw']) {
    script.OPS_SEASON = '2026';
    assert.equal(script.opsTab_(table), table);
    script.OPS_SEASON = '2027';
    assert.equal(script.opsTab_(table), table + '2027');
  }
});

test('paused merch never reaches Google or sends email', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected network'); });
  const body = JSON.stringify({ v: 1, type: 'merch-order', payload: { id: 'test', item: 'tee' } });
  const response = await onRequestPost({ request: new Request('https://example.invalid', { method: 'POST', body }), env: {} });
  assert.equal((await response.json()).error, 'merch-paused');
  assert.equal(upstream.mock.callCount(), 0);
  const script = vm.createContext({ ContentService: { createTextOutput: s => s } });
  vm.runInContext(read('../apps-script/ops-write-back.js'), script);
  assert.equal(script.doPost({ postData: { contents: body } }), 'error:merch-paused');
});
