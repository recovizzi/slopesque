// ?kit: RulesModal and RulesSection — the rules of a game in a large window, one section per part (its title, its
// text, a help line). Opened by its button: the focus goes back to it on closing. Static text.
import { useState } from 'react';
import { Button, Note, RulesModal, RulesSection } from '../../../design';

export const title = 'RulesModal, RulesSection';
export const order = 80;

export default function Rules() {
  const [open, setOpen] = useState(false);
  return (
    <div className="kit-row">
      <Button variant="ghost" size="sm" icon="info" onClick={() => setOpen(true)}>
        Règles du jeu
      </Button>
      {open && (
        <RulesModal title="Un jeu — les règles" onClose={() => setOpen(false)}>
          <RulesSection title="But">
            <p>
              Se débarrasser de toutes ses cartes <b>le premier</b>.
            </p>
          </RulesSection>
          <RulesSection title="Jouer">
            <p>Chacun à son tour pose autant de cartes, plus fortes, ou passe.</p>
            <Note>Le 2 est la plus forte : il ferme le pli.</Note>
          </RulesSection>
        </RulesModal>
      )}
    </div>
  );
}
