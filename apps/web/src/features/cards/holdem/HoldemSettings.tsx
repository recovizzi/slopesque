// The Hold'em's own settings in Partie: the starting stack, the blinds going up, the robots' level, and ending the
// game being played (the players still in it ranked by their chips).
import { useState } from 'react';
import { HOLDEM_EVERY, HOLDEM_STACKS } from '@slopesque/shared';
import { request } from '../../../app/net';
import { Button, ConfirmDialog, Field, Note, Select } from '../../../design';
import { BotLevelField, type GameSettings, type GameSettingsProps } from '../settings/fields';

/** What a robot does at each level, at the Hold'em. */
const LEVELS = [
  'Facile — suit trop, se trompe, bluffe peu',
  'Moyen — ses chances contre la cote du pot',
  "Fort — devine les mains d'après les mises, bluffe mieux",
];

const fmtEvery = (n: number) => (n ? `Toutes les ${n} mains` : 'Jamais');

function HoldemFields(p: GameSettingsProps) {
  const { cards, host, ack } = p;
  const [ending, setEnding] = useState(false);
  const hr = cards.settings.holdemRules,
    playing = cards.game === 'holdem' && !!cards.holdem && !cards.holdem.over;
  return (
    <>
      <Field label="Tapis de départ">
        <Select
          value={hr.stack}
          disabled={!host}
          onChange={async v => ack(await request('holdem:set-rules', { stack: Number(v) }))}
          options={HOLDEM_STACKS.map(n => ({ value: n, label: `${n} jetons (${n / 20} grosses blindes)` }))}
        />
      </Field>
      <Field label="Montée des blindes">
        <Select
          value={hr.every}
          disabled={!host}
          onChange={async v => ack(await request('holdem:set-rules', { every: Number(v) }))}
          options={HOLDEM_EVERY.map(n => ({
            value: n,
            label: n ? `Toutes les ${n} mains` : 'Jamais (blindes fixes 10 / 20)',
          }))}
        />
      </Field>
      <Note>
        Blindes de départ 10 / 20, puis 20 / 40, 30 / 60, 40 / 80… Plus le tapis est petit et les blindes montent vite,
        plus la partie est courte. À partir de la partie suivante.
      </Note>
      <BotLevelField {...p} levels={LEVELS} />
      {host && playing && (
        <>
          <Button variant="danger" onClick={() => setEnding(true)}>
            Terminer la partie
          </Button>
          {ending && (
            <ConfirmDialog
              title="Terminer la partie ?"
              confirm="Terminer la partie"
              onCancel={() => setEnding(false)}
              onConfirm={async () => {
                setEnding(false);
                ack(await request('holdem:end'));
              }}
            >
              Les joueurs encore en jeu sont classés selon leurs jetons.
            </ConfirmDialog>
          )}
          <Note>Les joueurs encore en jeu sont classés selon leurs jetons ; chacun reçoit les points de sa place.</Note>
        </>
      )}
    </>
  );
}

export const HOLDEM_SETTINGS: GameSettings = {
  Fields: HoldemFields,
  rows: (cards, { bots }) => {
    const hr = cards.settings.holdemRules ?? { stack: 1000, every: 10 };
    return [
      ['Tapis de départ', `Les mêmes jetons pour tous ; blindes de départ 10 / 20`, `${hr.stack} jetons`],
      ['Montée des blindes', '20 / 40, 30 / 60, 40 / 80… : la partie finit plus vite', fmtEvery(hr.every)],
      bots,
    ];
  },
};
