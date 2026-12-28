import { Artist, DiscoveryStatus } from '../types';

export interface SharedListData {
  name: string;
  statuses: Record<string, DiscoveryStatus>;
}

interface CompactPayload {
  v: 1;
  n?: string;
  m?: number[]; // must_see
  b?: number[]; // maybe
  k?: number[]; // known
  x?: number[]; // skip
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const standard = b64.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const binary = atob(standard);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSharedList(
  artists: Artist[],
  statuses: Record<string, DiscoveryStatus>,
  name: string
): string {
  const payload: CompactPayload = { v: 1 };
  const trimmed = name.trim().slice(0, 32);
  if (trimmed) payload.n = trimmed;

  const m: number[] = [];
  const b: number[] = [];
  const k: number[] = [];
  const x: number[] = [];

  artists.forEach((a, idx) => {
    const st = statuses[a.id];
    if (st === 'must_see') m.push(idx);
    else if (st === 'maybe') b.push(idx);
    else if (st === 'known') k.push(idx);
    else if (st === 'skip') x.push(idx);
  });

  if (m.length) payload.m = m;
  if (b.length) payload.b = b;
  if (k.length) payload.k = k;
  if (x.length) payload.x = x;

  return toBase64Url(JSON.stringify(payload));
}

export function decodeSharedList(artists: Artist[], encoded: string): SharedListData | null {
  try {
    const raw = fromBase64Url(encoded);
    const parsed = JSON.parse(raw) as CompactPayload;
    if (!parsed || parsed.v !== 1) return null;

    const statuses: Record<string, DiscoveryStatus> = {};
    const apply = (indices: number[] | undefined, status: DiscoveryStatus) => {
      if (!Array.isArray(indices)) return;
      indices.forEach((idx) => {
        if (typeof idx === 'number' && idx >= 0 && idx < artists.length) {
          statuses[artists[idx].id] = status;
        }
      });
    };

    apply(parsed.m, 'must_see');
    apply(parsed.b, 'maybe');
    apply(parsed.k, 'known');
    apply(parsed.x, 'skip');

    return {
      name: (parsed.n || '').trim(),
      statuses,
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(
  artists: Artist[],
  statuses: Record<string, DiscoveryStatus>,
  name: string
): string {
  const token = encodeSharedList(artists, statuses, name);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#s=${token}`;
}

export function readSharedListFromUrl(artists: Artist[]): SharedListData | null {
  try {
    const hash = window.location.hash || '';
    const match = hash.match(/[#&]s=([A-Za-z0-9_-]+)/);
    if (!match) return null;
    return decodeSharedList(artists, match[1]);
  } catch {
    return null;
  }
}
