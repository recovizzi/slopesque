// End-to-end: two players with the real extension, the real server and its services (`pnpm services:up`, `pnpm build`).
// Jalon 2: first launch, a room made by the admin, text chat (link, reply, reaction), presence, a server restart.
import { SERVER, WEB, admin, check, failures, player, prepareShots, shot, startServer, stopServer, until } from './lib.mjs';

prepareShots();
await startServer();
const key = admin('rooms:create', '--name', 'Les pays (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

async function enter(p, name) {
  const { page, frame } = await p.open();
  const welcome = frame.locator('.room-card.welcome');
  await welcome.waitFor();
  const code = (await welcome.locator('.code-text').textContent()).trim();
  check(/^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/.test(code), `${name}: the first launch shows a code drawn at random (${code})`);
  if (name === 'A') {   // A arrives with the default address: he types the server's on the first launch
    await welcome.locator('[name="server"]').fill(SERVER);
    await welcome.getByRole('button', { name: 'Vérifier' }).click();
    check(await until(async () => (await welcome.getByText('Serveur joignable ✓').count()) === 1), 'A: the server\'s address typed and checked on the first launch');
    await shot(page, '01-welcome');
  }
  await welcome.getByRole('button', { name: 'Continuer avec ce code' }).click();
  await frame.getByText('Aucun salon').waitFor();
  check(true, `${name}: no room yet: « Aucun salon »`);
  await frame.getByRole('button', { name: 'Choisir un salon' }).click();
  await frame.getByRole('button', { name: '+ Ajouter' }).click();
  await frame.locator('[name="roomKey"]').fill(key.toLowerCase().replace('-', ' '));
  await frame.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
  await frame.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
  await frame.locator('.chat-stage .chat').waitFor();
  await frame.locator('.backdrop').click({ force: true }).catch(() => {});
  // a pseudo, so the chat says who is who
  await frame.locator('.bar .avatar').click();
  check(await until(async () => (await frame.locator('.drawer-right [name="pseudo"]').inputValue()) !== ''), `${name}: the pseudo shown at the first opening of Profil`);
  await frame.locator('.drawer-right [name="pseudo"]').fill(name === 'A' ? 'Léa' : 'Hugo');
  await frame.locator('.drawer-right [name="pseudo"]').press('Enter');
  await frame.locator('.drawer-right [aria-label="Fermer"]').click();
  return { page, frame, code };
}

const A = await player('light', { presetServer: false }), B = await player('dark');
const a = await enter(A, 'A');
check(await until(async () => (await a.frame.getByText('Début de la conversation').count()) === 1), 'A: a new room: « Début de la conversation »');
check(await until(async () => (await a.frame.locator('.person', { hasText: 'hôte' }).count()) === 1), 'A: the first player hosts the room');
const b = await enter(B, 'B');
check(await until(async () => (await a.frame.locator('.person').count()) === 2), 'A sees B in the players');
check(await until(async () => (await a.frame.locator('.person', { hasText: 'Hugo' }).count()) === 1), 'A sees B\'s pseudo as soon as B changes it');

await a.frame.locator('[name="text"]').fill('salut, les règles : example.com/regles :rire:');
await a.frame.locator('[name="text"]').press('Enter');
const got = b.frame.locator('.msg', { hasText: 'salut, les règles' });
check(await until(async () => (await got.count()) === 1), 'B receives A\'s message');
check(await got.locator('a.msg-link[href="https://example.com/regles"]').count() === 1, 'the address is a link');
check((await got.textContent()).includes('😂'), 'the :rire: code became its emoji');

await got.locator('.msg-body').hover();
await got.locator('.react-reply').click();
await b.frame.locator('[name="text"]').fill('merci !');
await b.frame.locator('[name="text"]').press('Enter');
const reply = a.frame.locator('.msg.is-reply', { hasText: 'merci' });
check(await until(async () => (await reply.count()) === 1) && (await reply.locator('.reply-ref').textContent()).includes('salut'), 'A sees B\'s reply with its quote');
await reply.locator('.reply-ref').hover();
check(await until(async () => (await a.frame.locator('.quote-pop:not([hidden])').textContent().catch(() => '')).includes('example.com/regles')), 'hovering the quote: the message quoted, whole, in a bubble');
await a.frame.locator('[name="text"]').hover();

await a.frame.locator('.msg', { hasText: 'merci' }).locator('.msg-body').dblclick();
check(await until(async () => (await b.frame.locator('.msg', { hasText: 'merci' }).locator('.reaction').count()) === 1), 'a double click reacts; B sees the reaction');
await shot(a.page, '02-chat-light');
await shot(b.page, '03-chat-dark');

// ---- jalon 3: pictures (image, sticker, custom emoji), GIF window without a key, profile photo
const png = async (frame, w, h, color) => Buffer.from(await frame.evaluate(([w, h, color]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, 7); x.fill();
  return c.toDataURL('image/png').split(',')[1];
}, [w, h, color]), 'base64');
const say = async (frame, text) => { await frame.locator('[name="text"]').fill(text); await frame.locator('[name="text"]').press('Enter'); };
const chooseFile = async (frame, name, buffer) => {
  await frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  const [chooser] = await Promise.all([frame.page().waitForEvent('filechooser'), frame.getByRole('menuitem', { name: 'Fichier' }).click()]);
  await chooser.setFiles({ name, mimeType: 'image/png', buffer });
  await frame.locator('.chat-panel.upload .upload-choice').waitFor();
};
await chooseFile(a.frame, 'paysage.png', await png(a.frame, 1400, 900, '#2a6f97'));
await a.frame.getByRole('button', { name: /^Image/ }).click();
check(await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1), 'image: waiting above the field, not sent yet');
await shot(a.page, '05a-image-preview');
check(await b.frame.locator('.msg img.msg-image').count() === 0, 'image: nothing sent before Enter');
await say(a.frame, 'la vue depuis le refuge');
const pic = b.frame.locator('.msg img.msg-image');
check(await until(async () => (await pic.count()) === 1, 8000), 'image: sent by A with its text, shown to B');
check(await until(async () => (await b.frame.locator('.msg:has(img.msg-image) .msg-caption').textContent().catch(() => '')) === 'la vue depuis le refuge'), 'image: its text under it, in the same message');
check(await until(async () => (await a.frame.locator('.attach-bar').count()) === 0), 'image: the preview gone once sent');
check(await until(async () => await pic.evaluate(i => i.complete && i.naturalWidth === 1400 && i.src.includes('/media/')), 8000), 'image: served by our server (/media), 1400 px kept under 1600');

await chooseFile(a.frame, 'Bravo Léa.png', await png(a.frame, 400, 400, '#ef476f'));
await a.frame.getByRole('button', { name: /^Sticker/ }).click();
check(await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1, 8000), 'sticker: added to the room, waiting above the field');
await a.frame.locator('[name="text"]').press('Enter');   // alone, without a text
check(await until(async () => (await b.frame.locator('.msg img.msg-sticker').count()) === 1, 8000), 'sticker: sent alone, shown to B');
await b.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
await b.frame.getByRole('menuitem', { name: 'Sticker' }).click();
check(await until(async () => (await b.frame.locator('.sticker-grid .sticker-item').count()) === 1), 'sticker: in the room\'s library, for B too');
await b.frame.locator('.chat-panel.stickers [aria-label="Fermer"]').click();

await chooseFile(a.frame, 'Super Chat.png', await png(a.frame, 300, 300, '#06d6a0'));
await a.frame.getByRole('button', { name: /^Emoji/ }).click();
check(await a.frame.locator('[name="emojiName"]').inputValue() === 'super_chat', 'emoji: its name suggested from the file (super_chat)');
await a.frame.getByRole('button', { name: 'Ajouter aux emoji' }).click();
check(await until(async () => (await b.frame.locator('.msg.sys', { hasText: "a ajouté l'emoji" }).locator('img.emoji-custom').count()) === 1, 8000), 'emoji: added for the room, said in the chat');
await b.frame.locator('[name="text"]').fill('trop bien :super_chat:');
await b.frame.locator('[name="text"]').press('Enter');
check(await until(async () => (await a.frame.locator('.msg', { hasText: 'trop bien' }).locator('img.emoji-custom').count()) === 1, 8000), 'emoji: :super_chat: shown as its picture');

await a.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
await a.frame.getByRole('menuitem', { name: 'GIF' }).click();
check(await until(async () => (await a.frame.locator('.gif-pop .gif-status').textContent()).includes('aucune clé')), 'GIF: without a key, the window says why');
await a.page.keyboard.press('Escape');

await a.frame.locator('.bar .avatar').click();
const [ph] = await Promise.all([a.page.waitForEvent('filechooser'), a.frame.getByRole('button', { name: 'Ajouter une photo' }).click()]);
await ph.setFiles({ name: 'moi.png', mimeType: 'image/png', buffer: await png(a.frame, 640, 480, '#ffd166') });
check(await until(async () => (await b.frame.locator('.person', { hasText: 'Léa' }).locator('.avatar.has-photo img').count()) === 1, 8000), 'photo: A\'s photo shown to B in the players');
check(await until(async () => await a.frame.locator('.photo-wrap .avatar img').evaluate(i => i.complete && i.naturalWidth === 256 && i.naturalHeight === 256), 8000), 'photo: a 256 px square');
await shot(a.page, '05-photo');
// « Reprendre un compte »: wrong codes counted (3, then 5 min to wait); two here, then a right one counts from zero again
await a.frame.getByRole('button', { name: 'Changer de code utilisateur' }).click();
await a.frame.locator('.code-modal .choice', { hasText: 'Reprendre un compte existant' }).click();
for (const left of ['2 essais', '1 essai']) {
  await a.frame.locator('[name="codeInput"]').fill('ZZZZ-ZZZZ-ZZZZ-ZZZZ');
  await a.frame.locator('.code-modal').getByRole('button', { name: 'Continuer' }).click();
  check(await until(async () => (await a.frame.locator('.code-modal .alert').textContent().catch(() => '')).includes(`Encore ${left} avant 5 min d'attente`)), `account: an unknown code, « encore ${left} » before the 5 min wait`);
}
await a.frame.locator('[name="codeInput"]').fill(b.code);
await a.frame.locator('.code-modal').getByRole('button', { name: 'Continuer' }).click();
check(await until(async () => (await a.frame.locator('.code-modal').textContent().catch(() => '')).includes('Tu reprends le compte')), 'account: a right code (the counter back to zero)');
await a.page.keyboard.press('Escape');
await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
await shot(b.page, '06-pictures-dark');

// ---- jalon 4: commands, votes, social credit
await b.frame.locator('[name="text"]').fill('/');
check(await until(async () => (await b.frame.locator('.emoji-suggest li').count()) === 5), 'commands: « / » lists /activity, /hote, /credit-social, /kick, /effet');
await b.frame.locator('[name="text"]').fill('');
await say(b.frame, '/hote');
const vote = a.frame.locator('.msg.vote.is-open');
check(await until(async () => (await vote.count()) === 1, 8000) && (await vote.textContent()).includes('demande à devenir l\'hôte'), '/hote: a vote in the chat, for A too');
await shot(a.page, '07-vote');
await vote.getByRole('button', { name: 'Oui' }).click();
check(await until(async () => (await a.frame.locator('.person', { hasText: 'Hugo' }).getByText('hôte').count()) === 1, 8000), 'vote: everyone voted yes, B becomes the host');
check(await until(async () => (await a.frame.locator('.msg.vote .vote-result.ok').count()) === 1), 'vote: « Accepté »');
await say(a.frame, '/credit-social');
const modal = a.frame.locator('.modal.credit-modal');
await modal.locator('.credit-row', { hasText: 'Hugo' }).click();
await modal.locator('[name="creditAmount"]').fill('20');
check(await modal.locator('.credit-apply[data-v="1"] .hiero[data-glyph="1304f"]').count() === 1, 'credit: +20 shows its hieroglyph (liesse)');
await modal.locator('.credit-apply[data-v="1"]').click();
check(await until(async () => (await b.frame.locator('.msg.credit').textContent().catch(() => '')).includes('accorde 20 crédits sociaux à Toi'), 8000), 'credit: said in the chat, B sees it');
check(await until(async () => (await a.frame.locator('.person', { hasText: 'Hugo' }).locator('.credit-badge').textContent()) === '+20'), 'credit: B\'s badge +20 in the players');
await a.frame.locator('[name="text"]').fill('/credit-social hu');
check(await until(async () => (await a.frame.locator('.emoji-suggest li').first().textContent().catch(() => '')).includes('Hugo')), '/credit-social: the players suggested as I type');
await say(a.frame, '/credit-social Hugo + 5');
check(await until(async () => (await a.frame.locator('.person', { hasText: 'Hugo' }).locator('.credit-badge').textContent()) === '+25'), '/credit-social Hugo + 5: given at once, without the window');
await a.frame.locator('[name="text"]').fill('/activity car');
check(await until(async () => (await a.frame.locator('.emoji-suggest li').first().textContent().catch(() => '')).includes('cartes')), '/activity: the activities suggested as I type');
await a.frame.locator('[name="text"]').fill('');
await say(a.frame, '/activity');
check(await until(async () => (await a.frame.locator('.act-tile').count()) === 6), '/activity: the six kinds of activity');
await shot(a.page, '08-activity');
await a.frame.locator('.act-picker [aria-label="Fermer"]').click();
await say(a.frame, '/nimporte');
check(await until(async () => (await a.frame.locator('.chat-note').textContent().catch(() => '')).includes('Commande inconnue')), 'an unknown command: said to me only');

// ---- jalon 5: the Demi-disque (B is the host since the /hote vote)
const clickBoard = async (page, frame, fx, fy) => { const box = await frame.locator('.board:not([hidden])').boundingBox(); await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy); };
await say(b.frame, '/activity');
await b.frame.locator('.act-tile', { hasText: 'Demi-disque' }).click();
await b.frame.locator('.act-format', { hasText: 'Rayon libre' }).click();
check(await until(async () => (await a.frame.locator('.board:not([hidden])').count()) === 1, 8000), 'the host chose the Demi-disque: the disk for everyone');
await a.frame.getByRole('button', { name: 'Participer' }).click();
check(await until(async () => (await b.frame.locator('.msg.sys', { hasText: 'rejoint la partie' }).count()) >= 1), 'A joins the game (« Participer »)');
await b.frame.locator('[name="word"]').fill('La France');
await clickBoard(b.page, b.frame, 0.3, 0.5);
await b.frame.getByRole('button', { name: 'Lancer le tour' }).click();
check(await until(async () => (await a.frame.locator('.word').textContent().catch(() => '')).includes('La France'), 8000), 'round: A sees the word');
check(await a.frame.locator('.disk-rays [data-kind="target"], .ray-target').count() === 0, 'round: the host\'s ray hidden from A');
check(await a.frame.locator('.timer').count() === 1, 'round: the answer time runs');
await shot(a.page, '09-disk-guess');
await clickBoard(a.page, a.frame, 0.32, 0.5);
await a.frame.getByRole('button', { name: 'Valider mon rayon' }).click();
check(await until(async () => (await a.frame.locator('.results .result').count()) >= 2, 8000), 'every candidate validated: the results at once');
check(await until(async () => (await b.frame.locator('.results .perfect, .results .result b').count()) >= 1), 'the host sees the results');
await shot(a.page, '10-disk-reveal');
await a.frame.locator('.drawer-left .tab', { hasText: 'Classement' }).click();
check(await until(async () => Number(await a.frame.locator('.rank-row.is-me .rank-score').textContent()) > 0), 'A\'s score counts in the ranking');
await a.frame.locator('.drawer-left .tab', { hasText: 'Palmarès' }).click();
check(await until(async () => (await a.frame.locator('.drawer-left').textContent()).includes('Léa')), 'the Palmarès shows the round\'s results');
await shot(a.page, '10b-palmares');
await a.frame.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
await b.frame.getByRole('button', { name: 'Tour suivant' }).click();
check(await until(async () => (await b.frame.locator('[name="word"]').count()) === 1), 'next round: the host writes a new word');
// ---- jalon 6: the Sondage and the Roulette (B hosts)
await say(b.frame, '/activity sondage');   // written out: no window
await b.frame.locator('[data-poll="question"]').waitFor();
await b.frame.locator('[data-poll="question"]').fill('Où partir cet été ?');
await b.frame.locator('[data-poll="choice"][data-i="0"]').fill('Japon');
await b.frame.locator('[data-poll="choice"][data-i="1"]').fill('Islande');
check(await b.frame.locator('[data-poll="choice"][data-i="1"]').evaluate(e => e === document.activeElement), 'poll: typing keeps the focus in the field');
await b.frame.getByRole('button', { name: 'Publier le sondage' }).click();
check(await until(async () => (await a.frame.locator('.poll-option').count()) === 2, 8000), 'poll: published, A sees the choices');
await a.frame.locator('.poll-option', { hasText: 'Islande' }).click();
await a.frame.getByRole('button', { name: 'Valider ma réponse' }).click();
check(await until(async () => (await b.frame.locator('.poll-bars .bar-row.win').textContent().catch(() => '')).includes('Islande'), 8000), 'poll: every candidate answered, the results (Islande first)');
await shot(b.page, '11-poll-results');
await say(b.frame, '/activity');
await b.frame.locator('.act-tile', { hasText: 'Roulette' }).click();
await b.frame.locator('[data-wh="label"][data-i="0"]').waitFor();
await b.frame.locator('[data-wh="label"][data-i="0"]').fill('Pizza');
await b.frame.locator('[data-wh="label"][data-i="1"]').fill('Sushi');
check(await until(async () => (await a.frame.locator('.wheel-legend').textContent().catch(() => '')).includes('Sushi'), 8000), 'wheel: A watches it being built');
await b.frame.getByRole('button', { name: 'Lancer la roue' }).click();
check(await until(async () => (await a.frame.getByText('La roue tourne…').count()) >= 1, 5000), 'wheel: spinning for everyone');
check(await until(async () => /Pizza|Sushi/.test(await a.frame.locator('[data-winner]').textContent().catch(() => '')), 12000), 'wheel: the same winner shown after the spin');
check(await until(async () => (await a.frame.locator('[data-winner]').textContent()) === (await b.frame.locator('[data-winner]').textContent({ timeout: 1000 })), 12000), 'wheel: A and B see the same result');
await shot(a.page, '12-wheel-result');
// ---- jalon 7: the Trou du cul (A plays, robots on the free seats)
await say(b.frame, '/activity');
await b.frame.locator('.act-tile', { hasText: 'Cartes' }).click();
await b.frame.locator('.act-format', { hasText: 'Trou du cul' }).click();
await b.frame.locator('.bar .avatar').click();
await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
check(await until(async () => (await b.frame.locator('.drawer-right').getByLabel('Joueurs').locator('option').count()) === 6, 5000), 'cards: the Trou du cul offers 3 to 8 players');
await b.frame.locator('.drawer-right').getByLabel('Joueurs').selectOption('3');
await until(async () => (await b.frame.locator('.drawer-right').getByLabel('Joueurs').inputValue()) === '3');   // taken by the server
await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
await a.frame.getByRole('button', { name: 'Prendre une place' }).click();   // seated before the deal: the robots wait
check(await until(async () => (await a.frame.locator('.person, .rank-row', { hasText: 'spectateur' }).count()) === 0), 'cards: seated, A is a player (not a spectator)');
check(await until(async () => (await b.frame.locator('.cg-seat', { hasText: 'Léa' }).count()) === 1), 'cards: before the deal, B sees A at the table at once');
await b.frame.getByRole('button', { name: 'Distribuer' }).click();
check(await until(async () => (await a.frame.locator('.cg-hand .in-hand').count()) >= 17, 8000), 'cards: A sees his hand in a fan');
check(await a.frame.locator('.cg-seat').count() === 2 && (await a.frame.locator('.cg-seat .seat-bot').count()) === 2, 'cards: two robots on the free seats');
check(await b.frame.locator('.cg-hand').count() === 0, 'cards: B (not seated) sees no hand');
await say(b.frame, '/effet hammer Léa');
check(await until(async () => (await b.frame.locator('.fx-spot.on-seat').count()) === 1, 3000), '/effet hammer Léa: on Léa\'s place at the table (B watches)');
await b.page.waitForTimeout(3200);
await shot(a.page, '13-cards');
await a.frame.getByRole('button', { name: 'Quitter la table' }).click();
check(await until(async () => (await a.frame.locator('.cg-results').count()) === 1, 30000), 'cards: A left, the robots finished the round');
check(await until(async () => (await a.frame.locator('.cg-results li', { hasText: 'Toi' }).count()) === 1), 'cards: the round\'s points stay A\'s (last player of his seat)');
await shot(a.page, '14-cards-results');
await a.frame.locator('[data-action="table-join"]').click();
check(await until(async () => (await b.frame.locator('.msg.sys', { hasText: 'reprend sa place' }).count()) >= 1 || (await b.frame.locator('.msg.sys', { hasText: 'prend la place' }).count()) >= 1, 8000), 'cards: A takes a seat back');
// the Tarot at 5: A plays his own hand (bids, cards), robots on the four other seats
await say(b.frame, '/activity');
await b.frame.locator('.act-tile', { hasText: 'Cartes' }).click();
await b.frame.locator('.act-format', { hasText: 'Tarot' }).click();
await b.frame.locator('.bar .avatar').click();
await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
check(await until(async () => (await b.frame.locator('.drawer-right').getByRole('combobox', { name: 'Jeu', exact: true }).inputValue()) === 'tarot'
  && (await b.frame.locator('.drawer-right').getByLabel('Joueurs').locator('option').count()) === 2), 'cards: the Tarot offers 4 or 5 players only');
await b.frame.locator('.drawer-right').getByLabel('Joueurs').selectOption('5');
// the trumps dressed by the host: a picture named after its number goes on that trump, for everyone
const art = b.page.waitForEvent('filechooser');
await b.frame.getByRole('button', { name: 'Importer des images…' }).click();
await (await art).setFiles([{ name: 'atout-7.png', mimeType: 'image/png', buffer: await png(b.frame, 300, 420, '#7b2cbf') }]);
check(await until(async () => (await b.frame.locator('.trump-slot svg.has-art').count()) === 1, 10000), 'Tarot: the host dresses the 7 of trumps with a picture (by its file name)');
await shot(b.page, '14a-trump-art');
await a.frame.locator('.bar .avatar').click();
await a.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
check(await until(async () => (await a.frame.locator('.drawer-right .trump-view svg.has-art').count()) === 1), 'Tarot: A sees the host\'s picture on the 7 (Partie, read only)');
await shot(a.page, '14a-partie-read-only');
await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
check(await until(async () => (await b.frame.locator('.cg-title').textContent()) === 'Tarot à 5'), 'cards: the game, then its number of players in Partie');
if (await a.frame.getByRole('button', { name: 'Prendre une place' }).count()) await a.frame.getByRole('button', { name: 'Prendre une place' }).click();
await b.frame.getByRole('button', { name: 'Distribuer' }).click();
check(await until(async () => (await a.frame.locator('.cg-hand .in-hand').count()) === 15, 8000), 'Tarot à 5: A sees his 15 cards');
await shot(a.page, '14b-tarot');
await a.frame.getByRole('button', { name: 'Quitter la table' }).click();
check(await until(async () => (await a.frame.locator('.cg-results').count()) === 1, 40000), 'Tarot à 5: the robots finish the deal (honest: on what their seat may see)');
await shot(a.page, '14c-tarot-done');
await say(b.frame, '/activity');
await b.frame.locator('.act-tile', { hasText: 'Cartes' }).click();
await b.frame.locator('.act-format', { hasText: 'Trou du cul' }).click();
check(await until(async () => (await b.frame.locator('.msg.sys', { hasText: 'Manche 1 :' }).count()) === 0), 'chat: a new card session, the lines of the earlier ones no longer shown');
// ---- jalon 9: Low Tide, its address checked by the host
await say(b.frame, '/activity');
await b.frame.locator('.act-tile', { hasText: 'Jeux web' }).click();
await b.frame.locator('.act-format', { hasText: 'Low Tide' }).click();
await b.frame.locator('.bar .avatar').click();
await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
await b.frame.locator('[name="webUrl"]').fill(`${WEB.other}/`);
await b.frame.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
check(await until(async () => (await b.frame.locator('.drawer-right .alert').textContent().catch(() => '')).includes('Autre jeu'), 10000), 'Low Tide: a page declaring another name is refused');
await b.frame.locator('[name="webUrl"]').fill(`${WEB.ok}/`);
await b.frame.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
check(await until(async () => (await b.frame.locator('.ok-note').count()) === 1, 10000), 'Low Tide: the right page is saved for the room');
await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
check(await until(async () => (await a.frame.locator('iframe.web-frame').getAttribute('src').catch(() => '')) === `${WEB.ok}/`, 10000), 'Low Tide: A plays it in the game area');
await shot(a.page, '16-lowtide');
await say(b.frame, '/activity');
await b.frame.locator('.act-tile', { hasText: 'Chat' }).click();
check(await until(async () => (await a.frame.locator('.chat-stage .chat').isVisible())), 'back to the Chat activity');
await b.frame.locator('.chat-stage .chat').waitFor();   // B's chat moved from the drawer to the stage: its field is a new one
const list = a.frame.locator('.chat-stage .chat');
check(await until(async () => await list.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight < 40)), 'chat: opened at its bottom');
if (await list.evaluate(el => el.scrollHeight > el.clientHeight + 100)) {
  await list.evaluate(el => { el.scrollTop = 0; });
  check(await until(async () => (await a.frame.locator('.chat-stage .to-bottom').count()) === 1), 'chat: scrolled up, the button to go back down');
  await say(b.frame, 'un message pendant que A lit plus haut');
  check(await until(async () => (await a.frame.locator('.chat-stage .to-bottom b').textContent().catch(() => '')) === '1'), 'chat: the button counts the new messages');
  await shot(a.page, '16b-chat-bottom-button');
  await a.frame.locator('.chat-stage .to-bottom').click();
  check(await until(async () => (await a.frame.locator('.chat-stage .to-bottom').count()) === 0), 'chat: back at the bottom, the button gone');
} else check(false, 'chat: too short to scroll (the test needs more messages)');

// /effet: on everyone's screen, nothing kept
await a.frame.locator('[name="text"]').fill('/effet ');
check(await until(async () => (await a.frame.locator('.emoji-suggest li').count()) === 6), '/effet: the six effects suggested');
await say(a.frame, '/effet firework');
check(await until(async () => (await b.frame.locator('.fx-dim.on').count()) === 1 && (await b.frame.locator('.fx-layer canvas').count()) === 2), '/effet firework: B\'s area goes dark, the rockets in its sky');
await shot(b.page, '16c-firework');
await say(a.frame, '/effet tomato Hugo');
check(await until(async () => (await b.frame.locator('.fx-spot.in-middle .fx-stain').count()) === 1, 3000), '/effet tomato Hugo: the tomato bursts on Hugo\'s photo, for B');
await shot(b.page, '16d-tomato');
await say(a.frame, '/effet hammer Hugo');
check(await until(async () => (await a.frame.locator('.chat-note').textContent().catch(() => '')).includes('Un effet est déjà en cours sur une photo')), '/effet: one effect on a photo at a time (said to A)');
await b.page.waitForTimeout(3000);
await say(a.frame, '/effet screamer');
check(await until(async () => (await a.frame.locator('.chat-note').textContent().catch(() => '')).includes('Ajoute d\'abord une image')), '/effet screamer without a picture waiting: asks for one');
await chooseFile(a.frame, 'bou.png', await png(a.frame, 600, 400, '#7b2cbf'));
await a.frame.getByRole('button', { name: /^Image/ }).click();
await say(a.frame, '/effet screamer');
check(await until(async () => ((await b.frame.locator('.fx-screamer img').getAttribute('src').catch(() => '')) ?? '').startsWith('data:image/webp'), 4000), '/effet screamer: A\'s image a second on B\'s screen, sent once (not stored)');
check(await until(async () => (await b.frame.locator('.fx-screamer').count()) === 0, 4000), '/effet screamer: gone after its second');
check(await a.frame.locator('.attach-bar').count() === 0 && (await b.frame.locator('.msg img.msg-image').count()) === 1, '/effet screamer: the picture used, not sent in the chat');

// the Palmarès in the Chat activity too; the Partie tab, read only for a player who isn't the host
if (!(await a.frame.evaluate(() => document.body.classList.contains('left-open')))) await a.frame.locator('.bar [aria-label="Joueurs"]').click();
await a.frame.locator('.drawer-left .tab', { hasText: 'Palmarès' }).click();
check(await until(async () => (await a.frame.locator('.drawer-left .pal, .drawer-left [data-pal]').count()) > 0), 'Chat activity: the Palmarès can be read');
await a.frame.locator('.drawer-left .tab', { hasText: 'Joueurs' }).click();
await a.frame.locator('.bar .avatar').click();
await a.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
check(await until(async () => (await a.frame.locator('.drawer-right .ro-settings .ro-value').first().textContent().catch(() => '')) === 'Chat') && (await a.frame.locator('.drawer-right select').count()) === 0,
  'Partie: read only for a player who isn\'t the host (the settings, no control)');
await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
// ---- jalon 9: the shortcut, shown in the Extension tab; « Rester ouvert sur toutes les pages » off by default
check((await A.sw.evaluate(() => chrome.commands.getAll())).some(c => c.name === 'toggle-panel'), 'extension: the « toggle-panel » command exists');
await a.frame.locator('.bar .avatar').click();
await a.frame.locator('[data-action], .tab', { hasText: 'Extension' }).first().click();
check(await until(async () => (await a.frame.getByText('Raccourci clavier').count()) === 1), 'extension: the shortcut in the Extension tab');
check(!(await a.frame.getByRole('checkbox', { name: 'Rester ouvert sur toutes les pages' }).isChecked()), 'extension: « Rester ouvert sur toutes les pages » off by default');
check(await until(async () => /^Slopesque \d+\.\d+\.\d+$/.test(await a.frame.locator('.version-bubble').textContent().catch(() => '')) && (await a.frame.locator('.version-server').textContent().catch(() => '')).startsWith('serveur ')),
  'extension: its version in a bubble at the bottom of the tab (and the server\'s)');
await shot(a.page, '15-extension-tab');
await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();

// the server restarts during a poll: the panels say « Reconnexion… », then come back with the chat kept; the poll is
// lost, said in a window (once)
await say(b.frame, '/activity sondage');
await b.frame.getByRole('button', { name: 'Nouveau sondage' }).click({ timeout: 5000 }).catch(() => {});   // the last one's results
await b.frame.locator('[data-poll="question"]').fill('On mange où ?');
await b.frame.locator('[data-poll="choice"][data-i="0"]').fill('Pizza');
await b.frame.locator('[data-poll="choice"][data-i="1"]').fill('Sushi');
await b.frame.getByRole('button', { name: 'Publier le sondage' }).click();
await a.frame.locator('.poll-option').first().waitFor();
await stopServer();
check(await until(async () => (await a.frame.getByText('Reconnexion…').count()) === 1, 8000), 'server down: « Reconnexion… » in the header');
await startServer();
check(await until(async () => (await a.frame.getByText('Reconnexion…').count()) === 0, 15000), 'server back: reconnected');
check(await until(async () => (await a.frame.locator('.notice-modal').textContent().catch(() => '')).includes('le sondage'), 8000), 'server back: « Partie perdue » — the poll that was open, cancelled, said in a window');
await shot(a.page, '17-game-lost');
await a.frame.getByRole('button', { name: 'Compris' }).click();
await b.frame.getByRole('button', { name: 'Compris' }).click();
check(await a.frame.locator('.notice-modal').count() === 0 && (await a.frame.locator('.poll-option').count()) === 0, 'server back: the poll back to its first step, the window read once');
await say(b.frame, '/activity chat');
check(await until(async () => (await a.frame.locator('.chat-stage .msg', { hasText: 'merci' }).count()) === 1, 8000), 'server back: the chat kept');
await b.frame.locator('.chat-stage .chat').waitFor();   // B's chat moved from the drawer to the stage: its field is a new one

// a poll still open when the activity changes: it goes on in the chat, answered there, its results shown there
await say(b.frame, '/activity sondage');
await b.frame.getByRole('button', { name: 'Nouveau sondage' }).click({ timeout: 3000 }).catch(() => {});
await b.frame.locator('[data-poll="question"]').fill('Film ce soir ?');
await b.frame.locator('[data-poll="choice"][data-i="0"]').fill('Comédie');
await b.frame.locator('[data-poll="choice"][data-i="1"]').fill('Horreur');
await b.frame.getByRole('button', { name: 'Publier le sondage' }).click();
await a.frame.locator('.poll-option').first().waitFor();
await say(b.frame, '/activity chat');
check(await until(async () => (await a.frame.locator('.chat-poll.is-open', { hasText: 'Film ce soir ?' }).count()) === 1, 8000), 'activity changed during a poll: it goes on in the chat');
await a.frame.locator('.chat-poll .poll-option').first().click();
await shot(a.page, '18a-poll-in-chat');
await a.frame.locator('.chat-poll').getByRole('button', { name: 'Valider ma réponse' }).click();
check(await until(async () => (await a.frame.locator('.chat-poll.is-over').count()) === 1 && (await a.frame.locator('.chat-poll .vote-count').textContent()).includes('Terminé'), 8000),
  'the poll in the chat: answered there, closed when everyone answered, its results in the message');
await shot(a.page, '18b-poll-in-chat-results');
await a.frame.locator('[name="text"]').fill('toujours là ?');
await a.frame.locator('[name="text"]').press('Enter');
check(await until(async () => (await b.frame.locator('.msg', { hasText: 'toujours là' }).count()) === 1, 8000), 'after the restart, messages go through again');

// B closes his panel: after the 15 s grace, A sees him away
await b.page.close();
check(await until(async () => (await a.frame.locator('.person', { hasText: 'Hugo' }).locator('.presence').count()) === 1, 25000), 'B gone: away for A after the 15 s grace');
await shot(a.page, '04-presence');

admin('rooms:delete', key, '--yes');
check(await until(async () => (await a.frame.getByText('Salon inconnu').count()) === 1), 'the admin deletes the room: « Salon inconnu »');

// ---- « Rester ouvert sur toutes les pages »: a third player turns it on, changes page, opens a tab, closes everywhere
{
  const C = await player('light', { allSites: true });
  const { page, frame } = await C.open();
  await frame.locator('.room-card.welcome').getByRole('button', { name: 'Continuer avec ce code' }).click();
  await frame.getByText('Aucun salon').waitFor();
  await frame.getByRole('button', { name: 'Choisir un salon' }).click();
  await frame.getByRole('checkbox', { name: 'Rester ouvert sur toutes les pages' }).click();   // checked once the browser said yes
  check(await until(async () => await frame.getByRole('checkbox', { name: 'Rester ouvert sur toutes les pages' }).isChecked()), 'persistent panel: turned on (permission given)');
  await page.goto('https://example.org/autre-page');
  check(await until(async () => await page.evaluate(() => !!document.querySelector('slp-panel')), 8000), 'persistent panel: back by itself on the next page');
  const other = await C.ctx.newPage();
  await other.goto('https://example.org/troisieme');
  check(await until(async () => await other.evaluate(() => !!document.querySelector('slp-panel')), 8000), 'persistent panel: also in a new tab');
  const icon = async tabPage => C.sw.evaluate(async url => { const [t] = await chrome.tabs.query({ url }); await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['panel.js'] }); }, tabPage.url());
  const shown = p => p.evaluate(() => !!document.querySelector('slp-panel'));
  await icon(other);   // the icon (or the shortcut) closes it: closed everywhere, and it stays closed on the next page
  check(await until(async () => !(await shown(page)) && !(await shown(other)), 5000), 'persistent panel: closed by the icon, closed everywhere at once');
  await page.goto('https://example.org/quatrieme');
  await page.waitForTimeout(1500);
  check(!(await shown(page)), 'persistent panel: closed, it stays closed on the next page');
  await icon(page);    // opened again by the icon: it follows the pages again
  check(await until(async () => await shown(other), 5000), 'persistent panel: opened by the icon, open in the other tab too');
  await page.goto('https://example.org/cinquieme');
  check(await until(async () => await shown(page), 8000), 'persistent panel: opened by the icon, back on the next page');
  await C.close();
}

await A.close(); await B.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s)` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
