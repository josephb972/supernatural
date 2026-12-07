/** Files in and out of the app, behind a small interface so tests need no phone. */
export interface FilesPort {
  /** Writes text to a private temporary file and returns its uri. */
  writeTemp(name: string, text: string): Promise<string>;
  /** Opens the share sheet for the file (the only way data leaves, and only when she asks). */
  share(uri: string, mimeType: string, title: string): Promise<void>;
  /** Lets her pick a JSON file and returns its text, or null if she cancelled. */
  pickJson(): Promise<string | null>;
  /** Deletes a temporary file. Never throws. */
  remove(uri: string): Promise<void>;
  /** Deletes leftover exports and PDFs from the app's private cache. Never throws. */
  clearTemp(): Promise<void>;
}
