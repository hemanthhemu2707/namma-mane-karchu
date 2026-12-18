import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { query } from '../config/db';

const cache = new Map<string, { expires: number; destination: string }>();
const hosts = new Set(['maps.app.goo.gl','goo.gl','maps.google.com','www.google.com','google.com','maps.google.co.in','www.google.co.in','google.co.in']);

function coordinates(value: string) {
  const pair = value.trim().match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
  if (pair && Math.abs(+pair[1]) <= 90 && Math.abs(+pair[2]) <= 180) return pair[1] + ',' + pair[2];
}

// Only Google Maps paths can be fetched, including on every redirect.
function allowed(url: URL) {
  if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.port || url.username || url.password) return false;
  if (url.hostname === 'maps.app.goo.gl') return /^\/[\w-]+\/?$/.test(url.pathname);
  if (url.hostname === 'goo.gl') return /^\/maps\/[\w-]+\/?$/.test(url.pathname);
  return /^\/maps(?:\/|$)/.test(url.pathname) || (url.hostname.startsWith('maps.') && url.pathname === '/');
}

export async function resolveHomePin(value: string): Promise<string | undefined> {
  const input = value.trim();
  if (!input || input.length > 4096) return;
  if (!/^https?:\/\//i.test(input)) return input;
  let url = new URL(input);
  const signal = AbortSignal.timeout(8000);
  for (let hop = 0; hop < 6 && allowed(url); hop++) {
    const path = decodeURIComponent(url.pathname);
    const params = url.searchParams;
    // @lat,lng is the camera position, which can be far from the selected place.
    const pin = [...path.matchAll(/!3d(-?[\d.]+)!4d(-?[\d.]+)/g)].pop();
    if (pin) return coordinates(pin[1] + ',' + pin[2]);
    const route = path.match(/\/dir\/[^/]*\/([^/]+)/)?.[1];
    const label = params.get('destination') || route?.replace(/\+/g,' ') || params.get('query') || params.get('q') || params.get('daddr');
    if (label && coordinates(label)) return coordinates(label);
    if (label && !params.has('ftid') && !params.has('query_place_id') && !params.has('destination_place_id')) return label;
    const response = await fetch(url, {redirect:'manual',signal});
    const redirect = response.headers.get('location');
    if (redirect) {
      await response.body?.cancel();
      url = new URL(redirect, url);
      continue;
    }
    if (!response.ok || !response.body) return;
    // Google place shares with a feature ID often have no coordinates in the URL.
    // Read only the static preview metadata. Never return HTML or its signed URL.
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let head = '';
    try {
      while (head.length < 262144) {
        const {value: chunk, done} = await reader.read();
        if (done) break;
        head += decoder.decode(chunk,{stream:true});
        const tag = head.match(/<meta\b[^>]*og:image[^>]*>/i)?.[0];
        if (tag) {
          const center = tag.match(/[?&]center=([-\d.,%A-Fa-f]+)/)?.[1];
          if (center) return coordinates(decodeURIComponent(center));
          break;
        }
        if (head.includes('</head>')) break;
      }
    } finally { await reader.cancel(); }
    return;
  }
}

export async function getHomePin(req: AuthenticatedRequest, res: Response) {
  try {
    const {rows} = await query('SELECT fam_home_location FROM expance.tblfamily WHERE fam_id=$1',[req.user!.familyId]);
    const source = rows[0]?.fam_home_location?.trim();
    if (source) {
      const cached = cache.get(source);
      const destination = cached && cached.expires > Date.now() ? cached.destination : await resolveHomePin(source);
      if (destination) {
        if (cache.size >= 128) cache.clear();
        cache.set(source,{destination,expires:Date.now()+3600000});
        return res.json({success:true,destination,source});
      }
    }
  } catch { /* Keep the saved link available if Maps cannot be reached. */ }
  return res.status(422).json({success:false,message:'Map preview unavailable. Open the saved location in Google Maps.'});
}
