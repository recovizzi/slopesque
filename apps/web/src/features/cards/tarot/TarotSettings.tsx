// The Tarot's own settings in Partie: its won tricks seen again or not, the deal, the robots' level.
import { request } from '../../../app/net';
import { Checkbox, Note } from '../../../design';
import { BotLevelField, DealModeField, type GameSettings, type GameSettingsProps } from '../settings/fields';

/** What a robot does at each level, at the Tarot (and the Trou du cul). */
export const TAROT_BOT_LEVELS = [
  'Facile — des fautes, des enchères prudentes',
  'Moyen — les règles du jeu, un peu de hasard',
  'Fort — il calcule la fin de la donne',
];

function TarotFields(p: GameSettingsProps) {
  const { cards, host, ack } = p;
  return (
    <>
      <Checkbox
        label="Revoir les plis gagnés (au survol)"
        checked={cards.tricksVisible}
        disabled={!host}
        onChange={async visible => ack(await request('tarot:set-tricks-visible', { visible }))}
      />
      <Note>Décoché, la partie est plus dure : personne ne peut revoir les plis déjà joués.</Note>
      <DealModeField {...p} />
      <BotLevelField {...p} levels={TAROT_BOT_LEVELS} />
    </>
  );
}

export const TAROT_SETTINGS: GameSettings = {
  Fields: TarotFields,
  rows: (cards, { bots, deal }) => [
    ['Revoir les plis gagnés', "Au survol d'un joueur ou de sa pile", cards.tricksVisible ? 'Oui' : 'Non'],
    bots,
    deal,
  ],
};
