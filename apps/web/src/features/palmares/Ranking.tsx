// The ranking (left drawer, in a game with points: the Demi-disque, the cards): the podium, then everyone with his
// score in this game (scoreKey), in PlayerRows; the host can hand over his role from it. The e2e reads
// `.rank-row.is-me .rank-score`.
import { scoreKey, type MemberView } from '@slopesque/shared';
import { usePlayers } from '../../app/players';
import { useStore } from '../../app/store';
import { Avatar, cls, cssVars, IconButton, List, PlayerRow, ScrollArea } from '../../design';

export function Ranking({ onGiveHost }: { onGiveHost: (m: MemberView) => void }) {
  const room = useStore(s => s.room)!,
    players = usePlayers();
  const key = scoreKey(room.activity) ?? 'disk',
    pts = (p: MemberView) => p.scores[key] ?? 0; // this game's ranking
  const ranked = [...room.members].sort((a, b) => pts(b) - pts(a));
  const podium = [ranked[1], ranked[0], ranked[2]].filter(Boolean) as MemberView[];
  return (
    <>
      <div className="rank-podium">
        {podium.map(p => {
          const rank = ranked.indexOf(p) + 1;
          return (
            <div key={p.id} className={`rank-step rank-step-${rank}`}>
              <Avatar name={p.name} hue={p.hue} photo={p.photo} />
              <span className="rank-step-name">{p.name}</span>
              <span className="rank-step-score">{pts(p)}</span>
              <div className="rank-step-block" style={cssVars({ c: players.color(p.id) })}>
                {rank}
              </div>
            </div>
          );
        })}
      </div>
      <ScrollArea className="ranking-scroll">
        <List as="ol" variant="bare" className="ranking">
          {ranked.map((p, i) => {
            const host = players.isHost(p.id);
            return (
              <PlayerRow
                key={p.id}
                className={cls('rank-row', players.isMe(p.id) && 'is-me')}
                mark="dot"
                rank={i + 1}
                name={p.name}
                hue={p.hue}
                host={host}
                presence={{ state: p.presence, since: p.awaySince }}
                spectator={!p.playing && !host}
                aside={
                  <>
                    <span className="rank-score">{pts(p)}</span>
                    {players.isHost(players.me) && !players.isMe(p.id) && (
                      <IconButton
                        icon="crown"
                        size="sm"
                        label="Donner le rôle d'hôte"
                        title={`Donner le rôle d'hôte à ${p.name}`}
                        onClick={() => onGiveHost(p)}
                      />
                    )}
                  </>
                }
              />
            );
          })}
        </List>
      </ScrollArea>
    </>
  );
}
