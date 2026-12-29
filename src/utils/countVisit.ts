// Anonymous visit counter: sends "first visit today?" and a coarse source, nothing else.
// The last-visit date stays in this browser and is never transmitted.
const DAY_KEY = 'balance_croatia_2027_last_visit_day';
const NETLIFY_HOST = 'balance-croatia-2027.netlify.app';
// Functions-only draft deploy: hosts the counter without using a production deploy
const COUNTER_URL = 'https://counter-test--balance-croatia-2027.netlify.app/api/hit';

function visitSource(): string {
  if (!document.referrer) return 'direct';
  try {
    const host = new URL(document.referrer).hostname;
    if (host === location.hostname) return 'direct';
    const match = ['reddit', 'facebook', 'instagram', 'google'].find((s) =>
      host.split('.').includes(s)
    );
    return match ?? 'other';
  } catch {
    return 'other';
  }
}

export function countVisit(): void {
  const host = location.hostname;
  const onNetlify = host === NETLIFY_HOST || host.endsWith(`--${NETLIFY_HOST}`);
  if (!onNetlify && host !== 'smasherr.github.io') return;
  if (navigator.webdriver) return; // automated browsers

  const today = new Date().toISOString().slice(0, 10);
  let first = true;
  try {
    first = localStorage.getItem(DAY_KEY) !== today;
    localStorage.setItem(DAY_KEY, today);
  } catch {
    // storage blocked: count as a new visitor
  }
  fetch(onNetlify ? '/api/hit' : COUNTER_URL, {
    method: 'POST',
    body: `${first ? 1 : 0},${visitSource()}`,
    keepalive: true,
    credentials: 'omit',
  }).catch(() => {});
}
