// This server's package.json, read once when the application starts (a provider, not a constant read at import time):
// its version, and the oldest extension it accepts (pnpm release --min-extension).
import { readFileSync } from 'node:fs';
import type { FactoryProvider } from '@nestjs/common';

export interface ServerPackage {
  version: string;
  slopesque?: { minExtension?: string };
}
export const SERVER_PACKAGE = Symbol('SERVER_PACKAGE');

export const serverPackage: FactoryProvider<ServerPackage> = {
  provide: SERVER_PACKAGE,
  useFactory: () => {
    try {
      return JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as ServerPackage;
    } catch {
      return { version: '?' };
    }
  },
};
