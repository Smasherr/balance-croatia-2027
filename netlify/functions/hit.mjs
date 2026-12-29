// Visit counter without tracking: stores only daily totals. No cookies, IPs, user agents or visitor IDs.
import { getStore } from '@netlify/blobs';

const HOSTS = { 'balance-croatia-2027.netlify.app': 'netlify', 'smasherr.github.io': 'github' };
const SOURCES = ['direct', 'reddit', 'facebook', 'instagram', 'google', 'other'];
const SHARDS = 8; // spreads concurrent writes so conditional updates rarely collide

const siteOf = (origin) => {
  try {
    const host = new URL(origin).hostname;
    if (HOSTS[host]) return HOSTS[host];
    return host.endsWith('--balance-croatia-2027.netlify.app') ? 'preview' : null;
  } catch {
    return null;
  }
};

export default async (req) => {
  const origin = req.headers.get('origin') || '';
  const site = siteOf(origin);
  if (!site) return new Response(null, { status: 403 });
  const headers = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
  if (req.method !== 'POST') return new Response(null, { status: 405, headers });

  const [first, source] = (await req.text()).slice(0, 40).split(',');
  const src = SOURCES.includes(source) ? source : 'other';
  const store = getStore({ name: 'visits', consistency: 'strong' });
  const day = new Date().toISOString().slice(0, 10);

  for (let attempt = 0; attempt < 6; attempt++) {
    const key = `${site}/${day}/${Math.floor(Math.random() * SHARDS)}`;
    const cur = await store.getWithMetadata(key, { type: 'json' });
    const next = cur?.data ?? { views: 0, visitors: 0, sources: {} };
    next.views += 1;
    if (first === '1') {
      next.visitors += 1;
      next.sources[src] = (next.sources[src] || 0) + 1;
    }
    const { modified } = await store.setJSON(
      key,
      next,
      cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true }
    );
    if (modified) return new Response(null, { status: 204, headers });
  }
  return new Response(null, { status: 503, headers });
};

export const config = { path: '/api/hit' };
