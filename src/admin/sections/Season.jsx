import { useEffect, useState } from 'react';
import { Card, PageHeader } from '../ui';
import { CONFIG_CSV_URL, mapConfig, parseCSV } from '../../lib/sheet';
import { postWrite } from '../../lib/sheetWrite';
import { DEFAULT_SEASON, peoriaDay, seasonError, seasonView, usesForm } from '../../lib/season';

const field = 'block [color-scheme:dark] mt-1.5 w-full min-w-0 min-h-11 rounded-lg bg-[#0a0a0a] border border-zinc-700 px-3 py-2 text-sm text-white focus:border-amber-400';
const tasks = [
  ['jan', 'January', 'Ask Tri-County Tennis in Peoria about singles and doubles dates. Check Dunlap court availability.'],
  ['form', 'By March 1', 'Test the 2027 application as a student. Share it with DHS and publish the link.'],
  ['review', 'April 10–25', 'Close submissions after April 9 and review applications privately.'],
  ['award', 'Late April / early May', 'Coordinate DHS Awards Night and get permission to publish names.'],
  ['court', 'By May 1', 'Recheck Tri-County’s calendar and the DHS court reservation.'],
  ['signup', 'May 24', 'Test registration, open the form and email the update list.'],
  ['play', 'Tournament week', 'Close registration, check the public draws and post the scores link.'],
];
const checklistKey = 'a4a-2027-checklist';

function Checklist() {
  const [done, setDone] = useState(() => {
    try { return JSON.parse(localStorage.getItem(checklistKey)) || {}; } catch { return {}; }
  });
  const [failed, setFailed] = useState(false);
  function toggle(id) {
    const next = { ...done, [id]: !done[id] };
    setDone(next);
    try { localStorage.setItem(checklistKey, JSON.stringify(next)); } catch { setFailed(true); }
  }
  return (
    <Card className="p-5">
      <h3 className="text-white font-bold">Season checklist</h3>
      <p className="text-xs mt-1 text-zinc-400">{failed ? 'Storage unavailable. Checks last for this visit only.' : 'Saved on this device. Checks never change the site.'}</p>
      <div className="mt-4 divide-y divide-zinc-800">
        {tasks.map(([id, when, what]) => (
          <label key={id} className="flex gap-3 py-3 cursor-pointer">
            <input type="checkbox" className="accent-amber-400 size-4 mt-0.5 shrink-0" checked={!!done[id]} onChange={() => toggle(id)} />
            <span className="text-sm text-zinc-300"><strong className="block mb-1 text-xs text-amber-300">{when}</strong>{what}</span>
          </label>
        ))}
      </div>
      <a className="text-amber-300 text-sm underline" href="https://tricountytennis.com/contact/" target="_blank" rel="noopener noreferrer">Contact Tri-County Tennis</a>
    </Card>
  );
}

function Editor({ initial }) {
  const [draft, setDraft] = useState(initial);
  const [names, setNames] = useState(initial.recipients.join('\n'));
  const [preview, setPreview] = useState(peoriaDay);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const update = patch => { setDraft({ ...draft, ...patch }); setMessage(''); };
  const season = {
    ...draft,
    recipients: draft.scholarship === 'awarded' ? names.split('\n').map(n => n.trim()).filter(Boolean) : [],
    applicationUrl: usesForm(draft.scholarship) ? draft.applicationUrl.trim() : '',
    registrationUrl: usesForm(draft.registration) ? draft.registrationUrl.trim() : '',
    resultsUrl: draft.resultsUrl.trim(),
  };
  const error = seasonError(season);
  const view = !error && seasonView(season, preview || peoriaDay());

  async function publish(event) {
    event.preventDefault();
    if (error || saving) return;
    const input = event.currentTarget.elements.publishKey;
    const key = input.value;
    input.value = '';
    setSaving(true);
    setMessage('');
    const receipt = await postWrite('season', { key, season });
    setSaving(false);
    if (receipt.confirmed) {
      setDraft({ ...season, revision: season.revision + 1 });
      setNames(season.recipients.join('\n'));
      setMessage('Published. Allow up to three minutes for open pages to refresh.');
    } else if (receipt.error === 'stale') setMessage('Another revision is live. Reload before editing again.');
    else if (receipt.error === 'forbidden') setMessage('Publishing key missing or incorrect. Check SEASON_KEY in Apps Script.');
    else setMessage('No confirmation. Check Config before retrying. Publishing needs the updated Apps Script and Pages Function.');
  }

  return (
    <Card className="p-5">
      <form onSubmit={publish}>
        <fieldset disabled={saving} className="space-y-4 min-w-0 text-sm font-medium">
          <label className="block">Tournament Saturday
            <input type="date" className={field} value={draft.saturday} min="2027-01-02" max="2027-12-25" step="7" onChange={e => update({ saturday: e.target.value })} />
          </label>
          <label className="block">Scholarship
            <select className={field} value={draft.scholarship} onChange={e => update({ scholarship: e.target.value })}>
              <option value="upcoming">Upcoming</option>
              <option value="scheduled">Schedule for March 1 – April 9</option>
              <option value="open">Open now through April 9</option>
              <option value="review">Closed for review</option>
              <option value="awarded">Publish recipients</option>
            </select>
          </label>
          {usesForm(draft.scholarship) && <label className="block">2027 application link
            <input className={field} type="url" placeholder="Google Doc or Google Form" value={draft.applicationUrl} onChange={e => update({ applicationUrl: e.target.value })} />
          </label>}
          {draft.scholarship === 'awarded' && <label className="block">Approved public names, one per line
            <textarea className={field} rows="3" value={names} onChange={e => { setNames(e.target.value); setMessage(''); }} />
          </label>}
          <label className="block">Tournament registration
            <select className={field} value={draft.registration} onChange={e => update({ registration: e.target.value })}>
              <option value="upcoming">Upcoming · collect emails</option>
              <option value="scheduled">Schedule for May 24</option>
              <option value="open">Open now</option>
              <option value="closed">Closed · stop signups</option>
            </select>
          </label>
          {usesForm(draft.registration) && <label className="block">2027 registration link
            <input className={field} type="url" placeholder="Google Form responder link" value={draft.registrationUrl} onChange={e => update({ registrationUrl: e.target.value })} />
          </label>}
          <label className="block">2027 draws and results link (optional)
            <input className={field} type="url" placeholder="Public Google Sheet" value={draft.resultsUrl} onChange={e => update({ resultsUrl: e.target.value })} />
          </label>
          {draft.resultsUrl && <p className="text-xs text-amber-200">Use a separate, view-only sheet with public scores and champions. Keep the roster and ops sheet private.</p>}
          <div className="rounded-xl border border-amber-400/30 p-4 space-y-2 bg-amber-400/5">
            <label className="block text-xs text-amber-300">Homepage preview · Peoria date
              <input type="date" className={field} value={preview} onChange={e => setPreview(e.target.value)} />
            </label>
            {error ? <p role="alert" className="text-amber-200">{error}</p> : <>
              <p className="text-lg font-bold">{view.weekend}</p>
              <p className="font-bold">{view.title}</p>
              <p className="text-zinc-300 break-words">{view.note}</p>
              <p className="text-amber-300">{view.action?.label || (view.notify && 'Notify me when registration opens')}</p>
            </>}
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">Links are public in Config as soon as you publish, even when scheduled. Set response windows in Google Forms separately. This panel never sends email.</p>
          <label className="block">Publishing key
            <input type="password" name="publishKey" autoComplete="off" className={field} required />
          </label>
          <button type="submit" disabled={!!error || saving} className="rounded-lg min-h-11 bg-amber-400 text-black px-5 font-bold disabled:opacity-50">
            {saving ? 'Publishing…' : 'Publish 2027 season'}
          </button>
          {message && <p role="status" className="text-sm text-zinc-200">{message}</p>}
        </fieldset>
      </form>
    </Card>
  );
}

export default function Season() {
  const [initial, setInitial] = useState();
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(CONFIG_CSV_URL, { signal: ctrl.signal, cache: 'no-store' })
      .then(r => { if (!r.ok) throw Error(); return r.text(); })
      .then(text => {
        const rows = parseCSV(text);
        if (rows[0]?.[0]?.trim().toLowerCase() !== 'key') throw Error();
        const { season = DEFAULT_SEASON } = mapConfig(rows);
        if (!ctrl.signal.aborted) setInitial(season);
      })
      .catch(() => { if (!ctrl.signal.aborted) setInitial(null); });
    return () => ctrl.abort();
  }, []);
  return (
    <>
      <PageHeader title="2027 season" subtitle="Publish homepage and scholarship updates. The 2026 desk and results stay separate." />
      <div className="grid gap-4 md:grid-cols-[1.35fr_1fr] items-start">
        {initial ? <Editor initial={initial} /> : <p role="status">{initial === null ? 'Could not read the season. Check the Config sheet and reload.' : 'Loading season…'}</p>}
        <Checklist />
      </div>
    </>
  );
}
