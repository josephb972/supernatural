import type { FilesPort } from './ports';

export interface FakeFiles extends FilesPort {
  files: Map<string, string>;
  shared: { uri: string; mimeType: string; title: string; text: string | undefined }[];
  /** What the picker will return next (null = cancelled). */
  next: string | null;
  failShare: boolean;
  cleared: number;
}

export function fakeFiles(): FakeFiles {
  let n = 0;
  const f: FakeFiles = {
    files: new Map(),
    shared: [],
    next: null,
    failShare: false,
    cleared: 0,
    writeTemp: async (name, text) => {
      const uri = `file:///cache/${++n}-${name}`;
      f.files.set(uri, text);
      return uri;
    },
    share: async (uri, mimeType, title) => {
      if (f.failShare) throw new Error('no share');
      f.shared.push({ uri, mimeType, title, text: f.files.get(uri) });
    },
    pickJson: async () => f.next,
    remove: async (uri) => void f.files.delete(uri),
    clearTemp: async () => {
      f.cleared++;
      f.files.clear();
    },
  };
  return f;
}
