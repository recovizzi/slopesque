// The host's settings shared by the card games, in Partie (CardsSettings): the deal « à l'ancienne » or not, the
// robots' level (each game names its levels), and what a game gives to say its own settings — its fields for the host,
// its lines for the others (GameInfo: what a setting is, the host's choice).
import type { ReactNode } from 'react';
import type { CardsView, DealMode } from '@slopesque/shared';
import { request } from '../../../app/net';
import { Field, Note, Select } from '../../../design';
import { BOT_LEVELS } from './texts';

/** A request's answer: a refusal shown (the store's Toast). */
export type Ack = (r: { ok: boolean; error?: string }) => void;

/** A setting as the players who aren't the host read it: its name, what it is (and does), the host's choice. */
export type InfoRow = [label: string, help: string, value: ReactNode];

/** What a game's own settings get: the table, the host or not (the others see them greyed), the refusal's display. */
export interface GameSettingsProps {
  cards: CardsView;
  host: boolean;
  ack: Ack;
}

/** A card game's own settings: its fields (for the host), and its lines (for the others) around the common ones. */
export interface GameSettings {
  Fields: (p: GameSettingsProps) => ReactNode;
  rows: (cards: CardsView, common: { bots: InfoRow; deal: InfoRow }) => InfoRow[];
}

/** The ways of dealing. */
const DEAL_MODES: readonly DealMode[] = ['random', 'classic'];

/** A value of a Select among the allowed ones (none: not one of them). */
export const oneOf = <T extends string | number>(list: readonly T[], v: string) => list.find(x => String(x) === v);

/** « Distribution »: the pack shuffled, or dealt as at a table (the games that declare it: dealMode). */
export function DealModeField({ cards, host, ack }: GameSettingsProps) {
  const deal = cards.settings.dealMode;
  return (
    <>
      <Field label="Distribution">
        <Select
          value={deal}
          disabled={!host}
          onChange={async v => {
            const mode = oneOf(DEAL_MODES, v);
            if (mode) ack(await request('cards:set-deal-mode', { mode }));
          }}
          options={[
            { value: 'random', label: 'Aléatoire — le paquet mélangé à chaque donne' },
            { value: 'classic', label: "À l'ancienne — plis ramassés, coupe, distribution par paquets" },
          ]}
        />
      </Field>
      <Note>
        {deal === 'classic'
          ? "Comme à table : les couleurs restent groupées, plus de mains déséquilibrées (longues couleurs, coupes franches). La première donne d'une partie est mélangée."
          : "Le hasard pur : des mains souvent équilibrées. « À l'ancienne » en donne de plus déséquilibrées."}{' '}
        À partir de la donne suivante.
      </Note>
    </>
  );
}

/** « Niveau des robots », whatever the game; `levels`: what each level does at this game. */
export function BotLevelField({ cards, host, ack, levels }: GameSettingsProps & { levels: readonly string[] }) {
  return (
    <>
      <Field label="Niveau des robots">
        <Select
          value={cards.settings.bots}
          disabled={!host}
          onChange={async v => {
            const level = oneOf(BOT_LEVELS, v);
            if (level) ack(await request('cards:set-bots', { level }));
          }}
          options={BOT_LEVELS.map((v, i) => ({ value: v, label: levels[i]! }))}
        />
      </Field>
      <Note>
        Les robots jouent comme un joueur : avec ce que leur place voit, jamais les cartes des autres. Le niveau vaut
        pour tous les jeux de cartes.
      </Note>
    </>
  );
}
