// The web integrations (Low Tide...): the host sets each one's address (`RoomState.web`).
import { z } from 'zod';

export const webIntents = {
  'web:set': z.object({ integration: z.enum(['lowtide']), url: z.url().max(300) }),
} as const;

export interface webResults {
  'web:set': null;
}
