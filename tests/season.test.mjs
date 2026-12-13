import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { DEFAULT_SEASON, peoriaDay, seasonError, seasonView } from '../src/lib/season.js';
import { mapConfig, parseCSV } from '../src/lib/sheet.js';
import { onRequestPost } from '../functions/api/write.js';

const scheduled = {
  ...DEFAULT_SEASON,
  scholarship: 'scheduled', applicationUrl: 'https://docs.google.com/document/d/abc/edit',
  registration: 'scheduled', registrationUrl: 'https://forms.gle/registration',
  resultsUrl: 'https://docs.google.com/spreadsheets/d/public-draw/view',
};
const viewAt = iso => seasonView(scheduled, peoriaDay(Date.parse(iso)));

test('firm weekend and email capture are the defaults, even without approved forms', () => {
  for (const day of ['2026-12-13', '2027-03-01', '2027-05-24']) {
    const view = seasonView(DEFAULT_SEASON, day);
    assert.equal(view.weekend, 'July 10–11, 2027');
    assert.equal(view.action, null);
    assert.equal(view.notify, true);
    assert.equal(view.application, null);
  }
  assert.equal(seasonView(DEFAULT_SEASON, '2027-07-10').notify, false);
  assert.equal(seasonView(DEFAULT_SEASON, '2027-07-11').action, null);
});

test('Peoria midnight boundaries, spring DST, and inclusive application deadline', () => {
  assert.equal(seasonError(scheduled), '');
  assert.equal(viewAt('2027-03-01T05:59:59Z').application, null);
  assert.equal(viewAt('2027-03-01T06:00:00Z').action.href, scheduled.applicationUrl);
  assert.equal(viewAt('2027-04-10T04:59:59Z').action.href, scheduled.applicationUrl);
  const review = viewAt('2027-04-10T05:00:00Z');
  assert.equal(review.application, null);
  assert.equal(review.action.label, 'Meet past recipients');
  assert.equal(viewAt('2027-05-24T04:59:59Z').notify, true);
  assert.equal(viewAt('2027-05-24T05:00:00Z').action.href, scheduled.registrationUrl);
  assert.equal(viewAt('2027-05-24T05:00:00Z').notify, false);
  assert.doesNotMatch(viewAt('2027-06-01T05:00:00Z').details, /apply|April or May/i);
});

test('manual controls, approved awards and end-of-season actions', () => {
  const awarded = { ...scheduled, scholarship: 'awarded', applicationUrl: '', recipients: ['Example Scholar'] };
  assert.equal(seasonError(awarded), '');
  assert.equal(seasonView(awarded, '2027-04-30').action.label, 'Meet the 2027 scholars');
  assert.equal(seasonView(awarded, '2027-05-24').action.label, 'Register to play');
  assert.deepEqual(seasonView(awarded, '2027-05-24').recipients, awarded.recipients);
  const closed = { ...awarded, registration: 'closed', registrationUrl: '' };
  assert.equal(seasonView(closed, '2027-06-01').action, null);
  assert.equal(seasonView(closed, '2027-06-01').notify, false);
  assert.equal(seasonView({ ...scheduled, registration: 'open' }, '2027-05-18').action.href, scheduled.registrationUrl);
  assert.equal(viewAt('2027-07-10T04:59:59Z').action.href, scheduled.registrationUrl);
  assert.equal(viewAt('2027-07-10T05:00:00Z').action.href, scheduled.resultsUrl);
  assert.equal(viewAt('2027-07-12T04:59:59Z').action.label, 'View draws & scores');
  assert.equal(viewAt('2027-07-12T05:00:00Z').action.label, 'View 2027 results');
  const moved = { ...scheduled, saturday: '2027-07-31' };
  assert.equal(seasonView(moved, '2027-07-10').weekend, 'July 31–August 1, 2027');
  assert.equal(seasonView(moved, '2027-07-10').action.href, scheduled.registrationUrl);
  assert.equal(seasonView(moved, '2027-08-01').action.href, scheduled.resultsUrl);
});

test('bad Config rows, hidden names, old forms and untrusted destinations fail closed', () => {
  const row = ['season2027', JSON.stringify(scheduled)];
  assert.equal(mapConfig([row, row]).season, null);
  assert.equal(mapConfig([['season2027', 'not-json']]).season, null);
  for (const patch of [
    { saturday: '2027-07-11' }, { saturday: '2027-02-30' }, { saturday: '2026-07-11' },
    { scholarship: 'awarded', applicationUrl: '' }, { recipients: ['Private Candidate'] },
    { applicationUrl: '' }, { registrationUrl: 'https://forms.gle/rLnyakinZfkSePpv7?foo' },
    { applicationUrl: 'https://docs.google.com/document/d/11MrcbAXJIgxAz7ZRyTaMK8aIvh2XrE9n_lUvyoQY9Pw/edit' },
    { registrationUrl: 'https://forms.gle.example.com/test' }, { registrationUrl: 'javascript:alert(1)' },
    { resultsUrl: 'https://example.com/test' }, { resultsUrl: 'http://docs.google.com/spreadsheets/d/unsafe' },
  ]) {
    const invalid = { ...scheduled, ...patch };
    assert.ok(seasonError(invalid));
    assert.equal(mapConfig([['season2027', JSON.stringify(invalid)]]).season, null);
  }
});

test('the Pages adapter and Apps Script require a key, matching revision and specific receipt', async t => {
  const rows = [['raised', 1900], ['goal', 2000]];
  const sheet = { getRange: (row) => ({ setValues: ([data]) => { rows[row - 2] = data; } }) };
  const script = vm.createContext({
    ContentService: { createTextOutput: s => s },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'test-only-key' }) },
    SpreadsheetApp: { flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  });
  vm.runInContext(readFileSync(new URL('../apps-script/ops-write-back.js', import.meta.url), 'utf8'), script);
  script.sheetByName_ = name => { assert.equal(name, 'Config'); return sheet; };
  script.readRows_ = () => rows;
  const mock = t.mock.method(globalThis, 'fetch', async (_, options) =>
    new Response(script.doPost({ postData: { contents: options.body } })));
  const publish = (season, key = 'test-only-key') => onRequestPost({
    env: {}, request: new Request('https://example.invalid', { method: 'POST',
      body: JSON.stringify({ v: 1, type: 'season', payload: { key, season } }) }),
  });
  assert.equal((await publish({ ...scheduled, registrationUrl: '' })).status, 400);
  assert.equal(mock.mock.callCount(), 0);
  assert.equal((await publish(scheduled, 'wrong')).status, 403);
  assert.equal(rows.length, 2);
  assert.deepEqual(await (await publish({ ...scheduled, internal: 'private' })).json(), { ok: true, revision: 1 });
  assert.equal((await publish(scheduled)).status, 409);
  assert.equal(rows.length, 3);
  const csv = script.rowsToCsv_(rows);
  assert.doesNotMatch(csv, /test-only-key|private/);
  assert.deepEqual(mapConfig(parseCSV(csv)), { raised: 1900, goal: 2000, season: { ...scheduled, revision: 1 } });
  assert.equal((await publish({ ...DEFAULT_SEASON, revision: 1 })).status, 200);
  assert.equal(rows.length, 3);
  assert.equal(mapConfig(parseCSV(script.rowsToCsv_(rows))).season.revision, 2);
  mock.mock.mockImplementation(async () => new Response('ok'));
  assert.equal((await publish(scheduled)).status, 502);
});
