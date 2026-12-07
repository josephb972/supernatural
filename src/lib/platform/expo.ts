/** expo-local-authentication, expo-print and expo-sharing adapters. Thin on purpose. */
import * as LocalAuthentication from 'expo-local-authentication';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { AuthPort, PdfPort } from './ports';

/** A4 in points, as expo-print expects. */
export const A4 = { width: 595, height: 842 } as const;

export const expoAuthPort: AuthPort = {
  async available() {
    return (
      (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE
    );
  },
  async authenticate(reason) {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Not now',
    });
    return r.success;
  },
};

export const expoPdfPort: PdfPort = {
  async render(html) {
    const { uri } = await Print.printToFileAsync({ html, width: A4.width, height: A4.height });
    return uri;
  },
  async share(uri, title) {
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available');
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: title,
      UTI: 'com.adobe.pdf',
    });
  },
};
