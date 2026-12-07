import * as LocalAuthentication from 'expo-local-authentication';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { A4, expoAuthPort, expoPdfPort } from './expo';

jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1 },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(async () => ({ uri: 'file:///x.pdf' })),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(async () => {}),
}));

const la = LocalAuthentication as unknown as {
  getEnrolledLevelAsync: jest.Mock;
  authenticateAsync: jest.Mock;
};

describe('expoAuthPort', () => {
  it('is available only when the phone has a screen lock or biometrics', async () => {
    la.getEnrolledLevelAsync.mockResolvedValueOnce(0);
    expect(await expoAuthPort.available()).toBe(false);
    la.getEnrolledLevelAsync.mockResolvedValueOnce(1);
    expect(await expoAuthPort.available()).toBe(true);
  });

  it('returns whether authentication succeeded, and uses the phone PIN as a fallback', async () => {
    la.authenticateAsync.mockResolvedValueOnce({ success: true });
    expect(await expoAuthPort.authenticate('Unlock')).toBe(true);
    la.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    expect(await expoAuthPort.authenticate('Unlock')).toBe(false);
    expect(la.authenticateAsync.mock.calls[0][0]).toMatchObject({ promptMessage: 'Unlock' });
    expect(la.authenticateAsync.mock.calls[0][0].disableDeviceFallback).toBeUndefined();
  });
});

describe('expoPdfPort', () => {
  it('prints to an A4 file', async () => {
    expect(await expoPdfPort.render('<html></html>')).toBe('file:///x.pdf');
    expect((Print.printToFileAsync as jest.Mock).mock.calls[0][0]).toEqual({
      html: '<html></html>',
      ...A4,
    });
  });

  it('shares the file as a PDF when sharing exists', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(true);
    await expoPdfPort.share('file:///x.pdf', 'Summary');
    expect((Sharing.shareAsync as jest.Mock).mock.calls[0]).toEqual([
      'file:///x.pdf',
      { mimeType: 'application/pdf', dialogTitle: 'Summary', UTI: 'com.adobe.pdf' },
    ]);
  });

  it('refuses kindly (throws) when sharing is not available', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    await expect(expoPdfPort.share('file:///x.pdf', 'Summary')).rejects.toThrow();
  });
});
