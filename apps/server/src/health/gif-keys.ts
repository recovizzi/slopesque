// The GIF providers' keys the server reads, as /api/health and the console's services:check tell them (never a value).
import type { Env } from '../config/config.module.js';

const GIF_KEYS = ['KLIPY_API_KEY', 'GIPHY_API_KEY', 'KLIPY_API_KEY_WITH_AD'] as const;

/** The names of the keys that are set. */
export const configuredGifKeys = (env: Env) => GIF_KEYS.filter(k => env[k]);
