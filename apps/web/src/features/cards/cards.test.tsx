// The table's pieces render the markup the stylesheet, the animations and the e2e read (classes, data-*).
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { Tarot as TA } from '@slopesque/engines';
import type { CardsView } from '@slopesque/shared';
import { CardTable } from './CardTable';
import { BankCrown } from './holdem/Chips';
import { PreDeal } from './PreDeal';
import { KickButton, SeatLabel, SeatPill, TableBadge } from './SeatPill';
import { TableHead } from './TableHead';
import { LeaveTableButton, SeatWaitContext, TableCard, WatchBar } from './TablePieces';
import { CardBack, PlayingCard, TrumpCard } from './faces';
import { MiniCard } from './tarot/TarotCard';
import { TarotSeats } from './tarot/TarotSeats';
import { suitCard, trumpCard } from './tarot/model';

describe('cards', () => {
  test('a face: red or black, its value and suit in both corners, its name said', () => {
    const svg = html(<PlayingCard value="D" suit="H" label="Dame de cœur" className="small" />);
    expect(svg).toMatch(/^<svg class="card-svg red small" viewBox="0 0 60 84" role="img" aria-label="Dame de cœur">/);
    expect(svg.match(/<text x="6" y="17" class="cv">D<\/text>/g)).toHaveLength(2);
    expect(html(<PlayingCard value="7" suit="S" label="7 de pique" />)).toContain('class="card-svg black"');
  });
  test('a back', () =>
    expect(html(<CardBack className="mini" />)).toMatch(/^<svg class="card-svg back mini"[^>]*aria-hidden="true">/));
  test("a trump: its own clip and gradient; the host's picture", () => {
    const two = html(
      <>
        <TrumpCard n={7} />
        <TrumpCard n={7} />
      </>,
    );
    const ids = [...two.matchAll(/<clipPath id="([^"]+)"/g)].map(m => m[1]);
    expect(new Set(ids).size).toBe(2);
    expect(two).toContain(`clip-path="url(#${ids[0]})"`);
    const dressed = html(<TrumpCard n={0} art={{ src: 'https://x/excuse.png', still: null }} />);
    expect(dressed).toMatch(/class="card-svg trump excuse has-art"[^>]*aria-label="L&#x27;Excuse"/);
    expect(dressed).toContain('<image href="https://x/excuse.png"');
  });
  test('a card in short', () => {
    expect(html(<MiniCard card={suitCard('H', 14)} />)).toBe(
      '<span class="mini-card red" title="Roi de cœur">R♥️</span>',
    );
    expect(html(<MiniCard card={trumpCard(0)} />)).toContain('★');
  });
});

describe('a seat', () => {
  const robot = { name: 'Biscotte', color: 'var(--cg-robot)', hue: null, bot: true, photo: null, user: null };
  test('a robot: its grey, its icon, no empty line under its name', () => {
    const li = html(<SeatPill p={robot} data-seat="s3" sub={false} />);
    expect(li).toMatch(/^<li class="cg-seat is-robot" style="--c:var\(--cg-robot\)" data-seat="s3">/);
    expect(li).toContain(
      '<span class="seat-bot corner" role="img" aria-label="Robot" title="Un robot joue cette place">',
    );
    expect(li).not.toContain('seat-sub');
    expect(li).toContain('<span class="seat-name" title="Biscotte">Biscotte</span>');
    expect(li).toContain('<span class="avatar xs seat-avatar" style="--c:var(--cg-robot)">B</span>'); // its initial, on its grey
  });
  test("a player's photo; what goes under and beside the name", () => {
    const li = html(
      <SeatPill
        p={{ ...robot, name: 'Léa', hue: 222, bot: false, photo: 'https://x/l.png' }}
        sub="passe"
        side={<b>3</b>}
      />,
    );
    expect(li).toContain('class="avatar xs has-photo seat-avatar"');
    expect(li).toContain('<span class="seat-sub">passe</span>');
    expect(li).toContain('<span class="seat-side"><b>3</b></span>');
  });
  test('the kick: proposed after 30 s, or the vote running', () => {
    expect(html(<KickButton late={{ secs: 31, vote: false }} onKick={() => {}} />)).toMatch(
      /^<button type="button" class="seat-kick" data-action="kick" title="Son tour dure depuis 31 s/,
    );
    expect(html(<KickButton late={{ secs: 31, vote: true }} onKick={() => {}} />)).toBe(
      '<span class="seat-kick is-vote">vote en cours</span>',
    );
    expect(html(<KickButton late={null} onKick={() => {}} />)).toBe('');
  });
  test('a late seat: the red edge and « Exclure ? » under its pill, or the vote running', () => {
    const p = { name: 'Léa', color: 'red', hue: 222, bot: false, photo: null, user: null };
    const late = html(<SeatPill p={p} className="is-turn" lateSecs={34} lateVote={false} onKick={() => {}} />);
    expect(late).toMatch(/^<li class="cg-seat is-turn is-late"/);
    expect(late).toMatch(
      /<button type="button" class="seat-kick" data-action="kick"[^>]*>.*Exclure \?<\/button><\/li>$/,
    );
    expect(html(<SeatPill p={p} lateSecs={52} lateVote onKick={() => {}} />)).toContain(
      '<span class="seat-kick is-vote">vote en cours</span></li>',
    );
    const onTime = html(<SeatPill p={p} lateSecs={null} lateVote={false} onKick={() => {}} />);
    expect(onTime).not.toContain('is-late');
    expect(onTime).not.toContain('seat-kick');
  });
});

describe('sitting, watching, a card on the table', () => {
  const none = () => {};
  test('« Quitter la table »: an icon button while playing, its tooltip saying what happens; full size before the deal', () => {
    const icon = html(<LeaveTableButton onLeave={none} />);
    expect(icon).toMatch(
      /^<button class="icon-btn sm cg-leave" type="button" title="Quitter la table — un robot joue ta main à ta place" aria-label="Quitter la table" data-action="table-leave"><svg/,
    );
    expect(html(<LeaveTableButton onLeave={none} tip="avec tes jetons" />)).toContain(
      'title="Quitter la table — avec tes jetons"',
    );
    expect(html(<LeaveTableButton onLeave={none} when="before" />)).toBe(
      '<button class="btn ghost" type="button" data-action="table-leave">Quitter la table</button>',
    );
  });
  test('watching: why, then « Prendre une place » (a full table: in red, invalid); or other controls', () => {
    expect(html(<WatchBar text="Tu regardes la partie." onJoin={none} />)).toBe(
      '<div class="cg-watch"><p class="note cg-watch-text">Tu regardes la partie.</p>' +
        '<button class="btn cg-join" type="button" data-action="table-join">Prendre une place</button></div>',
    );
    const full = html(<WatchBar text="x" label="Table complète (4/4)" icon full onJoin={none} />);
    expect(full).toContain(
      '<button class="btn cg-join is-error" type="button" data-action="table-join" aria-invalid="true">',
    );
    expect(full).toContain('<svg');
    expect(full).toContain('Table complète (4/4)</button>');
    expect(html(<WatchBar>{<i>leave</i>}</WatchBar>)).toBe('<div class="cg-watch"><i>leave</i></div>');
  });
  test('waiting for a seat (SeatWaitContext): what the wait is, « Ne plus attendre » in place of the button', () => {
    const wait = { note: "Tu attends une place : tu t'assiéras à la donne suivante.", onCancel: none };
    expect(
      html(
        <SeatWaitContext.Provider value={wait}>
          <WatchBar text="Tu regardes la partie." onJoin={none} />
        </SeatWaitContext.Provider>,
      ),
    ).toBe(
      '<div class="cg-watch" data-waiting=""><p class="note cg-watch-text">Tu attends une place : tu' +
        ' t&#x27;assiéras à la donne suivante.</p><button class="btn ghost" type="button" data-action="table-unwait">' +
        'Ne plus attendre</button></div>',
    );
  });
  test('a card on the table: found by its id', () =>
    expect(
      html(
        <TableCard id="12H" className="game-mark">
          <b>face</b>
        </TableCard>,
      ),
    ).toBe('<span class="pcard on-table game-mark" data-card="12H"><b>face</b></span>'));
});

describe('the table: its header, its pills, a name in the results', () => {
  test('the header: a compact StageHead, the e2e marks kept; before the deal, no clock and no rules', () => {
    const head = html(<TableHead title="Tarot à 4" info={<b>à toi</b>} start={0} onRules={() => {}} />);
    expect(head).toMatch(/^<header class="stage-head compact cg-head"><b class="stage-head-title">/);
    expect(head).toContain('<span class="cg-title">Tarot à 4</span>');
    expect(head).toContain('<span class="stage-head-sub"><span class="cg-info"><b>à toi</b></span></span>');
    expect(head).toContain('<span role="timer" class="elapsed" title="Temps de jeu">');
    expect(head).toContain('data-action="cards-rules"');
    expect(head).not.toContain('table-leave');
    const seated = html(<TableHead title="Tarot à 4" info="x" start={0} onRules={() => {}} onLeave={() => {}} />);
    expect(seated.indexOf('data-action="table-leave"')).toBeGreaterThan(seated.indexOf('data-action="cards-rules"'));
    expect(html(<TableHead title="Hold'em" info="x" onLeave={() => {}} leaveTip="avec tes jetons" />)).toContain(
      'title="Quitter la table — avec tes jetons"',
    );
    const before = html(<TableHead title="Tarot à 4" info="Avant la donne" />);
    expect(before).not.toContain('timer');
    expect(before).not.toContain('cards-rules');
    expect(before).not.toContain('table-leave');
  });
  test('the skeleton: the header, the felt and its middle, the line, my side over the floor, the results last', () => {
    const table = html(
      <CardTable
        className="x-game"
        myTurn
        head={<i>head</i>}
        seats={<i>seats</i>}
        pile={<i>pile</i>}
        line="à toi"
        felt={<i>felt</i>}
        me={<i>me</i>}
        results={<i>results</i>}
      />,
    );
    expect(table).toBe(
      '<div class="cards-game x-game my-turn"><i>head</i><div class="cg-table"><i>seats</i>' +
        '<div class="cg-pile" data-pile=""><i>pile</i></div><p class="cg-pile-text">à toi</p><i>felt</i></div>' +
        '<div class="cg-me" data-toast-floor=""><i>me</i></div><i>results</i></div>',
    );
    const bare = html(
      <CardTable
        tableClassName="hd-table"
        pileClassName="hd-middle"
        head={null}
        seats={null}
        pile={null}
        line={false}
        me={null}
      />,
    );
    expect(bare).toBe(
      '<div class="cards-game"><div class="cg-table hd-table"><div class="cg-pile hd-middle" data-pile=""></div></div>' +
        '<div class="cg-me" data-toast-floor=""></div></div>',
    );
    expect(html(<CardTable head={null} seats={null} pile={null} line="" me={null} />)).toContain(
      '<p class="cg-pile-text"></p>',
    );
  });
  test("the Hold'em's biggest bank: design's crown, its emoji, on the seat's corner", () => {
    expect(html(<BankCrown />)).toBe(
      '<span class="crown emoji seat-crown" role="img" aria-label="La plus grosse banque" title="La plus grosse banque">👑</span>',
    );
  });
  test("a pill: a custom Badge in the table's colours", () => {
    expect(html(<TableBadge kind="president">Preneur</TableBadge>)).toBe(
      '<span class="tag custom cg-badge cg-badge-president">Preneur</span>',
    );
    expect(html(<TableBadge>Défense</TableBadge>)).toBe('<span class="tag custom cg-badge">Défense</span>');
  });
  test("a robot's name in the results: its icon after a space", () => {
    expect(html(<SeatLabel p={{ name: 'Biscotte', bot: true }} />)).toMatch(
      /^<span class="seat-name">Biscotte<\/span> <span class="seat-bot"/,
    );
  });
});

describe('the pills around the table (fix-seating-order)', () => {
  const who = (id: string) => ({ name: id, color: 'var(--cg-robot)', hue: null, bot: true, photo: null, user: null });
  const order = (markup: string) => [...markup.matchAll(/data-seat="([^"]+)"/g)].map(m => m[1]);
  const none = () => {};
  test('the Tarot, played to the right: the seat after mine on the right, the same pills deal after deal', () => {
    const table = ['s0', 's1', 's2', 's3'];
    let t: TA.Tarot | null = null;
    for (let deal = 1; deal <= 4; deal++) {
      t = TA.deal(table, t); // its own order starts with the first to speak: one seat further each deal
      const pills = html(
        <TarotSeats t={t} table={table} me="s2" who={who} wonView={null} showTricks late={null} onKick={none} />,
      );
      expect(order(pills)).toEqual(['s1', 's0', 's3']);
      expect(
        order(
          html(<TarotSeats t={t} table={table} me="" who={who} wonView={null} showTricks late={null} onKick={none} />),
        ),
      ).toEqual([...table].reverse());
    }
  });
  test("the Tarot: a late player's red edge and « Exclure ? » (card-games: every card game)", () => {
    const table = ['s0', 's1', 's2', 's3'],
      t = TA.deal(table, null),
      late = { seat: 's1', secs: 31, vote: false };
    const pills = html(
      <TarotSeats t={t} table={table} me="s2" who={who} wonView={null} showTricks late={late} onKick={none} />,
    );
    expect(pills.match(/class="cg-seat[^"]*is-late"/g)).toHaveLength(1);
    expect(pills).toMatch(/<li class="cg-seat[^"]*is-late" style="[^"]*" data-seat="s1"/);
    expect(pills.match(/data-action="kick"/g)).toHaveLength(1);
  });
});

describe('before the deal, the watcher’s button (fix-seating-order: my own seat each time I come back)', () => {
  const robot = { name: 'Biscotte', color: 'var(--cg-robot)', hue: null, bot: true, photo: null, user: null };
  const seat = (id: string, player: string | null, holder: string | null, freedAt: number | null) => ({
    id,
    player,
    scorer: player,
    bot: 'Biscotte',
    holder,
    freedAt,
  });
  const act = { send: () => {}, join: () => {}, leave: () => {}, deal: () => {}, kick: () => {}, rules: () => {} };
  const button = (seats: ReturnType<typeof seat>[]) =>
    html(
      <PreDeal
        game="tdc"
        c={{ game: 'tdc', settings: { tdc: seats.length }, seats } as Partial<CardsView> as CardsView}
        seated={false}
        me="u1"
        host={false}
        who={() => robot}
        full={false}
        act={act}
      />,
    );
  test.each([
    ['nobody held a seat', [seat('s0', null, null, null), seat('s1', null, null, null)], 'Prendre une place'],
    ['the seat I left, nobody since', [seat('s0', null, 'u1', 5), seat('s1', 'u2', 'u2', null)], 'Reprendre ma place'],
    ['another sat there since', [seat('s0', null, 'u3', 9), seat('s1', null, null, null)], 'Prendre une place'],
    ['players on every seat: one more at once', [seat('s0', 'u2', 'u2', null)], 'Prendre une place'],
    [
      'players on 8 seats, the most: wait',
      Array.from({ length: 8 }, (_, i) => seat(`s${i}`, `u${i + 2}`, null, null)),
      'Attendre une place',
    ],
  ])('%s: %s', (_, seats, label) => expect(button(seats)).toContain(`${label}</button>`));
});
