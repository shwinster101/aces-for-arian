// The public season is independent of the year of the scorekeeper's feeds.
// Date strings are calendar days in Peoria. Only convert instants at this boundary.
const peoria = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Chicago' });
export const peoriaDay = (now = Date.now()) => peoria.format(now);
export const SPRING = {
  applications: '2027-03-01',
  deadline: '2027-04-09',
  registration: '2027-05-24',
};

export const DEFAULT_SEASON = {
  revision: 0, saturday: '2027-07-10',
  scholarship: 'upcoming', applicationUrl: '', recipients: [],
  registration: 'upcoming', registrationUrl: '', resultsUrl: '',
};

function sunday(saturday) {
  const date = new Date(saturday);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

const month = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
export function weekendLabel(saturday) {
  const start = new Date(saturday);
  const end = new Date(sunday(saturday));
  const next = start.getUTCMonth() === end.getUTCMonth() ? '' : month.format(end) + ' ';
  return month.format(start) + ' ' + start.getUTCDate() + '–' + next + end.getUTCDate() + ', 2027';
}

export const usesForm = mode => mode === 'scheduled' || mode === 'open';

function publicLink(value, kind) {
  if (typeof value !== 'string' || !value.startsWith('https://') || value.length > 1500 || /\s/.test(value)) return false;
  try {
    const { protocol, host, pathname, username, password } = new URL(value);
    if (protocol !== 'https:' || username || password) return false;
    const path = decodeURIComponent(pathname);
    if (/11MrcbAXJIgxAz7ZRyTaMK8aIvh2XrE9n_lUvyoQY9Pw|rLnyakinZfkSePpv7/.test(path)) return false;
    if (kind === 'results') return host === 'docs.google.com' && /^\/spreadsheets\/d\/[\w-]+/.test(path);
    if (host === 'forms.gle') return /^\/[\w-]+\/?$/.test(path);
    if (host !== 'docs.google.com') return false;
    if (kind === 'scholarship' && /^\/document\/d\/[\w-]+/.test(path)) return true;
    return /^\/forms\/d\/(?:e\/)?[\w-]+\/viewform\/?$/.test(path);
  } catch { return false; }
}

// Same checks for HQ, the Pages write adapter and the public Config reader.
// Closed forms and unpublished names have no place in a public spreadsheet.
export function seasonError(s) {
  if (!s || !Number.isSafeInteger(s.revision) || s.revision < 0) return 'Invalid season revision.';
  if (typeof s.saturday !== 'string') return 'Choose a Saturday in 2027.';
  const date = new Date(s.saturday);
  if (!/^2027-\d\d-\d\d$/.test(s.saturday) || date.getUTCDay() !== 6 || date.toISOString().slice(0, 10) !== s.saturday)
    return 'Choose a Saturday in 2027.';
  if (!['upcoming', 'scheduled', 'open', 'review', 'awarded'].includes(s.scholarship)) return 'Choose a scholarship status.';
  if (!['upcoming', 'scheduled', 'open', 'closed'].includes(s.registration)) return 'Choose a registration status.';
  if (usesForm(s.scholarship) ? !publicLink(s.applicationUrl, 'scholarship') : s.applicationUrl !== '')
    return 'Use the 2027 Google Doc or a public Google Form for the scholarship.';
  if (usesForm(s.registration) ? !publicLink(s.registrationUrl, 'registration') : s.registrationUrl !== '')
    return 'Use the 2027 Google Form responder link for registration.';
  if (s.registrationUrl && s.registrationUrl === s.applicationUrl) return 'Use separate forms for applications and registration.';
  if (!Array.isArray(s.recipients) || s.recipients.some(n => typeof n !== 'string' || !n.trim() || n.length > 100 || /[@<>\r\n]/.test(n))
    || (s.scholarship === 'awarded') !== (s.recipients.length > 0))
    return 'Enter only approved recipient names, one per line, when announcing awards.';
  if (s.resultsUrl !== '' && !publicLink(s.resultsUrl, 'results')) return 'Use a public Google Sheet for 2027 draws and results.';
  return '';
}

export function seasonView(s = DEFAULT_SEASON, day = peoriaDay()) {
  const weekend = weekendLabel(s.saturday);
  const started = day >= s.saturday;
  const finished = day > sunday(s.saturday);
  const awarded = s.scholarship === 'awarded';
  const reviewing = s.scholarship === 'review' || (usesForm(s.scholarship) && day > SPRING.deadline);
  const applying = !reviewing && (s.scholarship === 'open' || (s.scholarship === 'scheduled' && day >= SPRING.applications));
  const registering = !started && (s.registration === 'open' || (s.registration === 'scheduled' && day >= SPRING.registration));
  const notify = !started && !registering && s.registration !== 'closed';
  const pastSpring = day > '2027-05-31';
  const scholarship = awarded ? 'Meet the 2027 scholars'
    : applying ? 'Scholarship applications are open'
    : reviewing ? (pastSpring ? 'Scholarship applications have closed' : 'Scholarship applications are under review')
    : day < SPRING.applications ? 'Scholarship applications open in March'
    : day <= SPRING.deadline ? 'Scholarship applications will be posted here'
    : '2027 scholarship updates';
  const details = awarded ? s.recipients.join(' · ')
    : applying ? 'Dunlap tennis seniors can apply through April 9. Awards will be announced in April or May.'
    : reviewing && !pastSpring ? 'Applications have closed. We’ll announce the recipients in April or May.'
    : s.scholarship === 'scheduled' && day < SPRING.applications ? 'Apply March 1 through April 9. Awards will be announced in April or May.'
    : day < SPRING.applications ? 'Awards will be announced in April or May.'
    : 'Check back here for news about the Arian Rahbar Memorial Tennis Scholarship.';
  const application = applying ? { label: 'Apply for the scholarship', href: s.applicationUrl } : null;
  const scholars = { label: awarded ? 'Meet the 2027 scholars' : 'Meet past recipients', href: '#scholarship' };
  const info = { weekend, notify, scholarship, details, application, recipients: s.recipients, reviewing };
  if (started) return { ...info, title: finished ? 'Thank you for playing' : 'Tournament weekend',
    action: s.resultsUrl ? { label: finished ? 'View 2027 results' : 'View draws & scores', href: s.resultsUrl } : null,
    note: finished ? 'Your support helps Dunlap tennis seniors through the Arian Rahbar Memorial Tennis Scholarship.'
      : s.resultsUrl ? '' : 'Check in at the courts for match times and scores.', finished };
  if (registering) return { ...info, title: 'Tournament registration is open',
    action: { label: 'Register to play', href: s.registrationUrl }, note: 'Join us at Dunlap to support the Arian Rahbar Memorial Tennis Scholarship.' };
  if (s.registration === 'closed') return { ...info, title: 'Registration closed', action: null, note: 'See you at the courts.' };
  if (applying || ((reviewing || awarded) && day < SPRING.registration)) {
    return { ...info, title: awarded ? 'Congratulations to our 2027 scholars' : scholarship,
      action: application || scholars, note: details, highlightScholarship: true };
  }
  return { ...info, title: 'Save the date', action: null,
    note: day < SPRING.applications ? (s.scholarship === 'scheduled'
      ? 'Scholarship applications run March 1 through April 9. Awards follow in April or May, and tournament registration opens in late May.'
      : 'Scholarship applications open in March. Awards follow in April or May, and tournament registration opens in late May.')
      : day < SPRING.registration ? 'Tournament registration opens in late May.' : 'Sign up for tournament registration updates.' };
}
