// The Sondage (poll): what a player sees of it, a poll continued in the chat, and the intents that run it.
import { z } from 'zod';
import { gifRef } from './common.js';

export type PollAnswer = number | string | [number, number];
export interface PollPicView {
  kind: 'image' | 'sticker' | 'gif';
  src: string;
  w: number;
  h: number;
}
/** A poll continued in the chat (the activity changed while it was open): answered there, its results shown there.
 *  While open, who answered (not what); closed, the answers (anonymous when secret) and the outcome. */
export interface ChatPollView {
  poll: NonNullable<PollView['poll']>;
  round: number;
  host: string | null;
  secret: boolean;
  seconds: number;
  deadline: number;
  answered: string[];
  closed: boolean;
  answers: Record<string, PollAnswer> | null;
  outcome: PollView['outcome'];
}
/** The Sondage as a player sees it: during the poll, only who answered and my own answer; then everything (names
 *  hidden when secret). */
export interface PollView {
  phase: 'writing' | 'open' | 'results';
  round: number;
  seconds: number;
  secret: boolean;
  poll: {
    kind: 'choices' | 'free' | 'gradient';
    question: string;
    choices: string[];
    pics: (PollPicView | null)[];
  } | null;
  answered: string[];
  mine: PollAnswer | null;
  answers: Record<string, PollAnswer> | null;
  outcome: {
    ranked: { key: string; label: string; ids: string[]; value: number }[];
    winner: string | null;
    hostEdge: boolean;
    tie: boolean;
  } | null;
  deadline: number | null;
}
export const POLL_DURATIONS = [180, 300, 900, 1800, 3600, 10800] as const;

export const pollIntents = {
  'poll:settings': z.object({
    seconds: z
      .union([z.literal(180), z.literal(300), z.literal(900), z.literal(1800), z.literal(3600), z.literal(10800)])
      .optional(),
    secret: z.boolean().optional(),
  }),
  'poll:publish': z.object({
    kind: z.enum(['choices', 'free', 'gradient']),
    question: z.string().trim().min(1).max(120),
    choices: z.array(z.string().trim().max(40)).max(8),
    // a choice's picture, found one way: an image uploaded for the poll, a sticker of the room, a GIF's link
    pics: z
      .array(
        z
          .union([
            z.object({ mediaId: z.string().uuid() }),
            z.object({ stickerId: z.string().uuid() }),
            z.object({ gif: gifRef }),
          ])
          .nullable(),
      )
      .max(8),
  }),
  'poll:answer': z.object({
    answer: z.union([
      z.number().int().min(0).max(7),
      z.string().trim().min(1).max(60),
      z.tuple([z.number(), z.number()]),
    ]),
  }),
  'poll:end': z.object({}),
  'poll:chat-answer': z.object({
    id: z.number().int().positive(),
    answer: z.union([
      z.number().int().min(0).max(7),
      z.string().trim().min(1).max(60),
      z.tuple([z.number(), z.number()]),
    ]),
  }),
  'poll:chat-end': z.object({ id: z.number().int().positive() }),
  'poll:next': z.object({}),
} as const;

export interface PollResults {
  'poll:settings': null;
  'poll:publish': null;
  'poll:answer': null;
  'poll:end': null;
  'poll:chat-answer': null;
  'poll:chat-end': null;
  'poll:next': null;
}
