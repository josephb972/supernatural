import { createContext, useContext, type ReactNode } from 'react';

import type { FilesPort } from '../files/ports';
import type { AuthPort, PdfPort } from './ports';

interface Value {
  auth: AuthPort | null;
  pdf: PdfPort | null;
  files?: FilesPort | null;
}

const Ctx = createContext<Value>({ auth: null, pdf: null, files: null });

/** Supplies biometrics and PDF. A missing port means the feature is not available on this device. */
export function PlatformProvider({
  auth,
  pdf,
  files = null,
  children,
}: Value & { children: ReactNode }) {
  return <Ctx.Provider value={{ auth, pdf, files }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx).auth;
export const usePdf = () => useContext(Ctx).pdf;
export const useFiles = () => useContext(Ctx).files ?? null;
