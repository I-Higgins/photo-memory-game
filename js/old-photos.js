// Family photo albums added in earlier versions are no longer shown or played.
// Their photos are left untouched in IndexedDB, and Home offers a backup file
// (the same .zip format as before) so nobody loses them.
import * as db from './db.js';
import { buildBackup, backupFileName, saveFile } from './backup.js';

/** True when this device still holds albums from an earlier version. Never creates the database. */
export async function hasOldAlbums() {
  try {
    if (typeof indexedDB === 'undefined') return false;
    if (indexedDB.databases) {
      const list = await indexedDB.databases();
      if (!list.some((d) => d.name === db.DB_NAME)) return false;
    }
    const albums = await db.listAlbums();
    return albums.some((a) => a.count > 0);
  } catch {
    return false;
  }
}

/** Share or download one .zip with every old album. Returns 'shared' | 'downloaded' | 'cancelled'. */
export async function saveOldPhotos() {
  const albums = await db.listAlbums();
  const { blob, albums: inFile } = await buildBackup(albums.filter((a) => a.count > 0).map((a) => a.id));
  return saveFile(blob, backupFileName(inFile));
}
