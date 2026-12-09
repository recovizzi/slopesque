// The Coinche's own settings in Partie: the score to reach, the deal, the robots' level.
import { COINCHE_TARGETS } from '@slopesque/shared';
import { request } from '../../../app/net';
import { Field, Note, Select } from '../../../design';
import { BotLevelField, DealModeField, type GameSettings, type GameSettingsProps } from '../settings/fields';

/** What a robot does at each level, at the Coinche. */
const LEVELS = [
  'Facile — des fautes, des enchères au hasard',
  'Moyen — compte les cartes, charge son partenaire',
  'Fort — simule la fin de la donne',
];

function CoincheFields(p: GameSettingsProps) {
  const { cards, host, ack } = p;
  return (
    <>
      <Field label="Objectif">
        <Select
          value={cards.settings.coincheTarget}
          disabled={!host}
          onChange={async v => ack(await request('coinche:set-target', { target: Number(v) }))}
          options={COINCHE_TARGETS.map(n => ({
            value: n,
            label: `${n} points${n === 1000 ? ' (une partie courte)' : ''}`,
          }))}
        />
      </Field>
      <Note>La première équipe à ce score gagne, après la donne qui l'y amène. À partir de la partie suivante.</Note>
      <DealModeField {...p} />
      <BotLevelField {...p} levels={LEVELS} />
    </>
  );
}

export const COINCHE_SETTINGS: GameSettings = {
  Fields: CoincheFields,
  rows: (cards, { bots, deal }) => [
    deal,
    ['Objectif', 'La première équipe à ce score gagne la partie', `${cards.settings.coincheTarget ?? 1000} points`],
    bots,
  ],
};
