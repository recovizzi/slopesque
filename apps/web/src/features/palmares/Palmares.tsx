// The Palmarès (openspec: leaderboard): every result kept with the room, by game, measure and period; asked to the
// server when shown and after each round. The filters, then one row per player (the measure in big, its context in
// small); the counting is model.ts.
import { useEffect, useState } from 'react';
import { hueColor } from '@slopesque/engines';
import { cardGameOf, type PalmaresEvent } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { cls, Dot, Field, Note, ScrollArea, Select, Stack, useNow } from '../../design';
import * as Pal from './model';
import { useInRoom } from '../../app/session';

export function Palmares() {
  const room = useInRoom(),
    me = useStore(s => s.account)!.id;
  const act = room.activity.activity;
  // the game being played
  const game: Pal.StatGame | 'all' = act === 'disk' ? 'disk' : act === 'cards' ? cardGameOf(room.activity) : 'all';
  const [events, setEvents] = useState<PalmaresEvent[]>([]);
  const [filter, setFilter] = useState<Pal.Filter>({ game, sort: Pal.SORTS[game][0]!.key as string, period: 'all' });
  const tick = Pal.palmaresTick(room); // a round or a deal over: asked again
  useEffect(() => {
    void request('palmares:list').then(r => {
      if (r.ok) setEvents(r.value);
    });
  }, [tick]);

  const f = filter,
    now = useNow(30_000),
    present = new Set(room.members.map(m => m.id));
  const stats: Pal.StatEvent[] = events.map(e => ({ ...e, color: hueColor(e.hue) }));
  const { sort, ranked, unranked } = Pal.ranked(Pal.rows(stats, f, now), f);
  const row = (r: Pal.Row, i: number | null) => {
    const cell = Pal.cells(r, f, sort.key);
    return (
      <li key={r.id} className={cls('pal-row', r.id === me && 'is-me')}>
        <span className="pal-rank">{i === null ? '–' : i + 1}</span>
        <Dot color={r.color} />
        <span className="pal-who">
          <b>{r.name}</b>
          {!present.has(r.id) && <i> (parti)</i>}
          <small>
            {cell.sub.join(' · ')} · {Pal.ago(r.last, now)}
          </small>
        </span>
        <span className="pal-main">{cell.main}</span>
      </li>
    );
  };
  return (
    <ScrollArea className="palmares-scroll" viewClassName="palmares">
      <Filters filter={f} sort={sort.key} onChange={setFilter} />
      {ranked.length || unranked.length ? (
        <>
          <ol className="pal-list">{ranked.map((r, i) => row(r, i))}</ol>
          {unranked.length > 0 && (
            <>
              <Note className="pal-sep">
                Moins de {sort.key === 'takeRate' ? '3 prises' : `${Pal.MIN_PLAYED} ${Pal.GAMES[f.game].unit}`} : pas
                encore classés sur ce taux
              </Note>
              <ol className="pal-list">{unranked.map(r => row(r, null))}</ol>
            </>
          )}
        </>
      ) : (
        <Note>
          Personne n'a encore joué {f.game === 'all' ? '' : `au ${Pal.GAMES[f.game].name} `}sur cette période.
        </Note>
      )}
      <Note className="pal-foot">
        {Pal.GAMES[f.game].name} : on compte les {Pal.GAMES[f.game].win}. Le palmarès garde tout, même après une
        réinitialisation des scores, et les joueurs partis.
      </Note>
    </ScrollArea>
  );
}

/** The game, the measure suited to it, the period. */
function Filters({ filter, sort, onChange }: { filter: Pal.Filter; sort: string; onChange: (f: Pal.Filter) => void }) {
  return (
    <div className="pal-filters">
      <Field label="Jeu">
        <Select
          className="pal-select"
          data-pal="game"
          value={filter.game}
          onChange={v => {
            const game = v as Pal.Filter['game'];
            onChange({ ...filter, game, sort: Pal.SORTS[game][0]!.key as string });
          }}
          options={(Object.keys(Pal.GAMES) as (Pal.StatGame | 'all')[]).map(k => ({
            value: k,
            label: Pal.GAMES[k].name,
          }))}
        />
      </Field>
      <Stack dir="row">
        <Field label="Classer par">
          <Select
            className="pal-select"
            data-pal="sort"
            value={sort}
            onChange={v => onChange({ ...filter, sort: v })}
            options={Pal.SORTS[filter.game].map(s => ({ value: s.key, label: s.label }))}
          />
        </Field>
        <Field label="Période">
          <Select
            className="pal-select"
            data-pal="period"
            value={String(filter.period)}
            onChange={v => onChange({ ...filter, period: (v === 'all' ? v : Number(v)) as Pal.Period })}
            options={(Object.keys(Pal.PERIODS) as Pal.Period[]).map(k => ({ value: String(k), label: Pal.PERIODS[k] }))}
          />
        </Field>
      </Stack>
    </div>
  );
}
