// Back up albums that were added in older versions as one .zip:
//   photo-pairs.json            manifest (albums, captions, order, cover)
//   photos/<id>.jpg             display image
//   thumbs/<id>.jpg             card thumbnail
// The game no longer adds or plays family photos; this only lets people keep
// the photos they added before. The format is unchanged.

import { writeZip } from './zip.js';
import * as db from './db.js';

export const FORMAT = 'photo-pairs-backup';

export async function buildBackup(albumIds, onProgress) {
  const albums = [];
  const files = [];
  for (const id of albumIds) {
    const album = await db.getAlbum(id);
    if (!album) continue;
    const photos = await db.listPhotos(id, true);
    albums.push({
      id: album.id,
      name: album.name,
      coverPhotoId: album.coverPhotoId,
      created: album.created,
      photos: photos.map((p) => ({ id: p.id, caption: p.caption || '', order: p.order, added: p.added })),
    });
    for (const p of photos) {
      files.push({ name: `photos/${p.id}.jpg`, data: p.display });
      files.push({ name: `thumbs/${p.id}.jpg`, data: p.thumb });
    }
  }
  const manifest = { format: FORMAT, version: 1, exported: new Date().toISOString(), albums };
  const all = [{ name: 'photo-pairs.json', data: JSON.stringify(manifest, null, 1) }, ...files];
  const blob = await writeZip(all, onProgress);
  return { blob, albums };
}

export function backupFileName(albums) {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const base = albums.length === 1 ? albums[0].name : 'All-albums';
  const safe = base.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'Album';
  return `${safe}-backup-${stamp}.zip`;
}

/** Share sheet with the file where supported (iPad), else a download. */
export async function saveFile(blob, name) {
  const file = new File([blob], name, { type: 'application/zip' });
  if (navigator.canShare && navigator.share) {
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        return 'shared';
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // fall through to download
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloaded';
}
