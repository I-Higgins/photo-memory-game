// A "source" is something you can play: one of the built-in picture packs.
// Family photo albums are no longer offered on the web version.
import { getPack } from './starter-packs.js';

/**
 * @returns {null | {type:'pack', id:string, key:string, name:string,
 *   photos:{id:string, caption:string}[]}}
 * Anything other than a known pack (for example an old saved album round) gives null.
 */
export async function loadSource(type, id) {
  if (type !== 'pack') return null;
  const p = getPack(id);
  if (!p) return null;
  return { type, id, key: `pack:${id}`, name: p.name, photos: p.photos.map(({ id: pid, caption }) => ({ id: pid, caption })) };
}

/** Image URLs for picture ids. Returns Map id -> { thumb, display }. */
export async function imageUrls(source, ids) {
  const out = new Map();
  const p = source.type === 'pack' ? getPack(source.id) : null;
  if (!p) return out;
  for (const ph of p.photos) if (ids.includes(ph.id)) out.set(ph.id, { thumb: ph.src, display: ph.src });
  return out;
}
