// A set of robots' names (openspec: add-decks-app, « Un jeu de noms de robots »): its ten names as the table's robot
// pills, one above the other on the felt, each name edited on its pill; the rows moved as a poll's choices (the
// library's useSortable: the grip, or ↑ ↓ on it). The rule is the engines' (BotNames): ten filled names, 14
// characters at most, all different (case and the spaces around left aside); a pill at fault is red, its reason
// under it, and saving waits until none is left. A new set starts with Slopesque's names and is created only at
// « Créer le jeu ». The names are a player's text: fields and React's text only.
import { BotNames } from '@slopesque/engines';
import { useState } from 'react';
import { DECK_NAME_MAX, type DeckView } from '@slopesque/shared';
import { Button, Felt, IconButton, Note, ScrollArea, SortHandle, TextInput, cls, useSortable } from '../../design';
import { BotPill } from './BotPills';
import { change } from './store';

interface Props {
  /** null: a new set. */
  design: DeckView | null;
  full: boolean;
  /** A new set's name. */
  name: string;
  onBack: () => void;
  onDelete: () => void;
}

const SAYS: Record<BotNames.Problem, string> = {
  empty: 'Un nom, s’il te plaît',
  long: `${BotNames.MAX} caractères au plus`,
  twin: 'Déjà pris plus haut',
};
const moved = <T,>(list: readonly T[], from: number, to: number) => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

export function BotsEditor({ design, full, name: first, onBack, onDelete }: Props) {
  const saved = design?.names ?? [...BotNames.DEFAULTS];
  const [names, setNames] = useState<string[]>(saved),
    [keys, setKeys] = useState(() => saved.map((_, i) => i)), // each row's own key: a field keeps its focus when moved
    [name, setName] = useState(design?.name ?? first),
    [busy, setBusy] = useState(false);
  const { attach, handleProps, live } = useSortable({
    count: names.length,
    onMove: (from, to) => {
      setNames(n => moved(n, from, to));
      setKeys(k => moved(k, from, to));
    },
    describe: (to, count) => `Nom ${to + 1} sur ${count}`,
  });
  const problems = BotNames.problems(names),
    wrong = problems.filter(Boolean).length,
    clean = names.map(BotNames.clean),
    title = name.trim() || first;
  const changed = !design || clean.join('\n') !== saved.join('\n') || title !== design.name;

  const save = async () => {
    setBusy(true);
    let ok = true;
    if (!design) ok = !!(await change('decks:create', { kind: 'bots', name: title, back: null, names: clean }));
    else {
      if (clean.join('\n') !== saved.join('\n')) ok = !!(await change('decks:names', { id: design.id, names: clean }));
      if (ok && title !== design.name) ok = !!(await change('decks:rename', { id: design.id, name: title }));
    }
    setBusy(false);
    if (ok) onBack();
  };
  return (
    <>
      <div className="dk-head">
        <IconButton icon="chevronLeft" label="Mes noms de robots" onClick={onBack} />
        <b className="dk-sheet-title">{design ? 'Robots' : 'Nouveau jeu'}</b>
        <TextInput
          className="dk-title-input"
          value={name}
          maxLength={DECK_NAME_MAX}
          aria-label="Nom du jeu"
          onChange={e => setName(e.target.value)}
        />
        {design && (
          <>
            <IconButton
              icon="copy"
              label={full ? 'Dupliquer : dix créations au plus' : 'Dupliquer ce jeu'}
              disabled={full}
              onClick={() => void change('decks:duplicate', { id: design.id })}
            />
            <IconButton icon="trash" label="Supprimer ce jeu" onClick={onDelete} />
          </>
        )}
      </div>
      <Note className="dk-help">
        Dix noms, tous différents : les robots de la table les piochent au hasard. Change un nom sur sa pastille ; la
        poignée (ou ↑ ↓) change l’ordre, et les trois premiers se voient sur le tapis.
      </Note>
      <Felt className="dk-bots-felt">
        <ScrollArea className="dk-bots-scroll">
          <ol className="dk-bots-list" ref={attach}>
            {names.map((n, i) => {
              const problem = problems[i],
                id = `dk-bot-${keys[i]}`;
              return (
                <li key={keys[i]} className="dk-bots-row">
                  <SortHandle {...handleProps(i)} label="Déplacer le nom" className="dk-bots-grip" />
                  <span className="dk-bots-rank">{i + 1}</span>
                  <span className="dk-bots-cell">
                    <BotPill
                      name={n}
                      className={cls('dk-bot-edit', problem && 'is-wrong')}
                      field={
                        <TextInput
                          className="dk-bot-input"
                          value={n}
                          maxLength={2 * BotNames.MAX} // the spaces around count here, not in the rule
                          aria-label={`Nom du robot ${i + 1}`}
                          aria-invalid={problem ? true : undefined}
                          aria-describedby={problem ? id : undefined}
                          autoComplete="off"
                          spellCheck={false}
                          onChange={e => {
                            const v = e.target.value;
                            setNames(list => list.map((x, k) => (k === i ? v : x)));
                          }}
                        />
                      }
                    />
                    {problem && (
                      <small id={id} className="dk-bot-problem">
                        {SAYS[problem]}
                      </small>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          {live}
        </ScrollArea>
      </Felt>
      <div className="dk-sheet-foot">
        {wrong > 0 && (
          <small className="dk-bots-wrong" role="status">
            {wrong > 1 ? `${wrong} noms à corriger` : 'Un nom à corriger'} pour enregistrer.
          </small>
        )}
        <Button variant="ghost" onClick={onBack}>
          Annuler
        </Button>
        <Button disabled={wrong > 0 || !changed || busy} onClick={() => void save()}>
          {design ? 'Enregistrer' : 'Créer le jeu'}
        </Button>
      </div>
    </>
  );
}
