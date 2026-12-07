import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { FilesPort } from './ports';

const LEFTOVER = /\.(pdf|json)$/i;

function sweep(dir: Directory) {
  for (const entry of dir.list()) {
    if (entry instanceof Directory) sweep(entry);
    else if (LEFTOVER.test(entry.name)) entry.delete();
  }
}

export const expoFilesPort: FilesPort = {
  async writeTemp(name, text) {
    const f = new File(Paths.cache, name);
    if (f.exists) f.delete();
    f.create();
    f.write(text);
    return f.uri;
  },
  async share(uri, mimeType, title) {
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available');
    await Sharing.shareAsync(uri, { mimeType, dialogTitle: title });
  },
  async pickJson() {
    const r = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });
    const asset = r.canceled ? null : r.assets[0];
    if (!asset) return null;
    const f = new File(asset.uri);
    try {
      return await f.text();
    } finally {
      try {
        f.delete();
      } catch {
        // The copy lives in the private cache; failing to delete it is harmless.
      }
    }
  },
  async remove(uri) {
    try {
      new File(uri).delete();
    } catch {
      // Already gone.
    }
  },
  async clearTemp() {
    try {
      sweep(Paths.cache);
    } catch {
      // Best effort.
    }
  },
};
