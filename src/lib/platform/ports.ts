/** Device features the passport needs, behind small interfaces so tests can fake them. */

export interface AuthPort {
  /** True when the phone has a screen lock or biometrics set up, so a lock can work. */
  available(): Promise<boolean>;
  /** Asks for fingerprint, face or phone PIN. Resolves false if cancelled or failed. */
  authenticate(reason: string): Promise<boolean>;
}

export interface PdfPort {
  /** Renders HTML to an A4 PDF file and returns its local uri. */
  render(html: string): Promise<string>;
  /** Opens the system share sheet for the file. Only ever called after she confirms. */
  share(uri: string, title: string): Promise<void>;
}
