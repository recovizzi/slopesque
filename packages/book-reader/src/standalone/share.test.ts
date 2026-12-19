// @vitest-environment happy-dom
// « Partager » and its menu (share.ts, placed by controls.ts): only for a page that has its own address; in the bar on
// a computer, alone in the corner on a phone; the menu opens on the copy of the link, closes on Escape, a click outside
// or « Fermer » and gives the focus back; the copy says « Lien copié », or selects the address when refused; the
// targets are links to their share pages; « Plus… » only where the system can share.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { word } from '../i18n.js';
import { mountControls, type Controls } from './controls.js';
import type { Shared } from './share-targets.js';

const BOOK: Shared = {
  title: 'Pipo en forêt',
  url: 'https://books.example/pipo-en-foret/',
  image: 'https://books.example/pipo-en-foret/og.jpg',
};
const reader = { prev() {}, next() {}, zoomIn() {}, zoomOut() {} };
const SHOW = { nav: true, indicator: true };

let narrow = false;
let controls: Controls | null = null;

beforeEach(() => {
  narrow = false;
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('max-width') ? narrow : false,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  controls?.dispose();
  controls = null;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function mount(lang: 'fr' | 'en' = 'fr', shared: Shared | null = BOOK) {
  const root = document.createElement('div');
  document.body.append(root);
  controls = mountControls(root, lang, reader, SHOW, null, shared);
  return root;
}
const shareButton = (root: ParentNode, lang: 'fr' | 'en' = 'fr') =>
  root.querySelector<HTMLButtonElement>(`button[aria-label="${word(lang, 'share')}"]`);
const sheet = (root: ParentNode) => root.querySelector('dialog')!;
const target = (root: ParentNode, id: string) => root.querySelector<HTMLElement>(`[data-target="${id}"]`)!;

function open(root: HTMLElement) {
  shareButton(root)!.click();
  return sheet(root);
}

test('no button without an address of its own (the single file, the archive)', () => {
  const root = mount('fr', null);
  expect(shareButton(root)).toBeNull();
  expect(root.querySelector('dialog')).toBeNull();
});

test('in the bar on a computer, after full screen, with its word; alone in the corner on a phone', () => {
  let root = mount();
  const button = shareButton(root)!;
  expect(button.parentElement?.className).toBe('mph-controls');
  expect(button.previousElementSibling?.getAttribute('aria-label')).toBe(word('fr', 'fullScreen'));
  expect(button.textContent).toBe('Partager');
  controls!.dispose();
  narrow = true;
  root = mount();
  expect(shareButton(root)!.parentElement).toBe(root);
  expect(shareButton(root)!.classList.contains('mph-share-corner')).toBe(true);
});

test('opens on « Copier le lien », first and apart, then the targets; Escape closes it and the focus comes back', () => {
  const root = mount();
  const dialog = open(root);
  expect(dialog.open).toBe(true);
  expect(dialog.getAttribute('aria-labelledby')).toBe('mph-share-heading');
  expect(root.querySelector('#mph-share-heading')?.textContent).toBe('Partager ce livre');
  expect(shareButton(root)!.getAttribute('aria-expanded')).toBe('true');
  expect(document.activeElement).toBe(target(root, 'copy'));
  const row = root.querySelector('.mph-share-row')!;
  expect([...row.children].map(c => c.getAttribute('data-target') ?? c.getAttribute('role') ?? c.className)).toEqual([
    'copy',
    'separator',
    'mph-share-scroller',
  ]);
  expect(target(root, 'copy').textContent).toBe('Copier le lien');
  dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(shareButton(root));
  expect(shareButton(root)!.getAttribute('aria-expanded')).toBe('false');
});

test('a click outside (on its backdrop) or « Fermer » closes it', () => {
  const root = mount();
  const dialog = open(root);
  target(root, 'whatsapp')
    .closest('li')!
    .dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(dialog.open).toBe(true);
  dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(dialog.open).toBe(false);
  open(root);
  root.querySelector<HTMLButtonElement>(`button[aria-label="${word('fr', 'close')}"]`)!.click();
  expect(dialog.open).toBe(false);
});

test('the book’s keys stay out of the menu', () => {
  const root = mount();
  const dialog = open(root);
  const heard = vi.fn();
  window.addEventListener('keydown', heard);
  target(root, 'copy').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  target(root, 'copy').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  window.removeEventListener('keydown', heard);
  expect(heard).not.toHaveBeenCalled();
  expect(dialog.open).toBe(true);
});

test('each target is a link to its share page, named for screen readers, a new tab for a web address', () => {
  const root = mount();
  open(root);
  const whatsapp = target(root, 'whatsapp') as HTMLAnchorElement;
  expect(whatsapp.tagName).toBe('A');
  expect(whatsapp.getAttribute('aria-label')).toBe('Partager sur WhatsApp');
  expect(whatsapp.href).toMatch(/^https:\/\/wa\.me\/\?text=/);
  expect([whatsapp.target, whatsapp.rel]).toEqual(['_blank', 'noopener noreferrer']);
  const email = target(root, 'email') as HTMLAnchorElement;
  expect(email.getAttribute('aria-label')).toBe('Envoyer par E-mail');
  expect(email.href).toMatch(/^mailto:\?subject=Pipo%20en%20for%C3%AAt&body=/);
  expect(email.target).toBe('');
  // a computer has no SMS
  expect(root.querySelector('[data-target="sms"]')).toBeNull();
  whatsapp.addEventListener('click', e => e.preventDefault());
  whatsapp.click();
  expect(sheet(root).open).toBe(false);
});

test('in English', () => {
  const root = mount('en');
  shareButton(root, 'en')!.click();
  expect(target(root, 'copy').textContent).toBe('Copy link');
  expect(target(root, 'whatsapp').getAttribute('aria-label')).toBe('Share on WhatsApp');
  expect(root.querySelector('#mph-share-heading')?.textContent).toBe('Share this book');
});

test('« Copier le lien » copies the address and says « Lien copié », then is itself again', async () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  vi.useFakeTimers();
  const root = mount();
  open(root);
  target(root, 'copy').click();
  await vi.waitFor(() => expect(target(root, 'copy').textContent).toBe('Lien copié'));
  expect(writeText).toHaveBeenCalledWith(BOOK.url);
  expect(root.querySelector('[role="status"]')?.textContent).toBe('Lien copié');
  vi.advanceTimersByTime(2000);
  expect(target(root, 'copy').textContent).toBe('Copier le lien');
});

test('a copy refused selects the address and says so', async () => {
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
  const root = mount();
  open(root);
  target(root, 'copy').click();
  const status = root.querySelector<HTMLElement>('[role="status"]')!;
  await vi.waitFor(() => expect(status.textContent).toBe(word('fr', 'copyFailed')));
  expect(status.dataset.shown).toBe('true');
  const address = root.querySelector<HTMLInputElement>('.mph-share-address')!;
  expect(document.activeElement).toBe(address);
  expect(address.value).toBe(BOOK.url);
  expect([address.selectionStart, address.selectionEnd]).toEqual([0, BOOK.url.length]);
});

test('« Plus… » only where the system can share; it shares the title and the address', async () => {
  let root = mount();
  open(root);
  expect(root.querySelector('[data-target="more"]')).toBeNull();
  controls!.dispose();
  const share = vi.fn<(data: ShareData) => Promise<void>>(() =>
    Promise.reject(new DOMException('closed', 'AbortError')),
  );
  vi.stubGlobal('navigator', { ...navigator, share, canShare: () => true });
  root = mount();
  const dialog = open(root);
  const more = target(root, 'more');
  expect(more.textContent).toBe('Plus…');
  expect(root.querySelector('.mph-share-list li:last-child [data-target="more"]')).toBe(more);
  more.click();
  expect(share).toHaveBeenCalledWith({ title: BOOK.title, url: BOOK.url });
  await Promise.resolve();
  expect(dialog.open).toBe(true);
  share.mockImplementation(() => Promise.resolve());
  more.click();
  await vi.waitFor(() => expect(dialog.open).toBe(false));
});

test('no « Plus… » when the system cannot share this page', () => {
  vi.stubGlobal('navigator', { ...navigator, share: () => Promise.resolve(), canShare: () => false });
  const root = mount();
  open(root);
  expect(root.querySelector('[data-target="more"]')).toBeNull();
});

test('the controls stay shown while the menu is open', () => {
  vi.useFakeTimers();
  const root = mount();
  open(root);
  vi.advanceTimersByTime(5000);
  expect(root.querySelector<HTMLElement>('.mph-controls')!.dataset.hidden).not.toBe('true');
  sheet(root).close();
  vi.advanceTimersByTime(3500);
  expect(root.querySelector<HTMLElement>('.mph-controls')!.dataset.hidden).toBe('true');
});

test('the row says which ends hide more marks; its arrows scroll it', () => {
  const root = mount();
  const list = root.querySelector<HTMLElement>('.mph-share-list')!;
  Object.defineProperties(list, { scrollWidth: { value: 700 }, clientWidth: { value: 300 } });
  const scrollBy = vi.fn();
  list.scrollBy = scrollBy;
  open(root);
  const frame = root.querySelector<HTMLElement>('.mph-share-scroller')!;
  expect(frame.dataset.more).toBe('end');
  root.querySelector<HTMLButtonElement>('.mph-share-arrow[data-side="end"]')!.click();
  expect(scrollBy).toHaveBeenCalledWith({ left: 225, behavior: 'smooth' });
  list.scrollLeft = 200;
  list.dispatchEvent(new Event('scroll'));
  expect(frame.dataset.more).toBe('start end');
  list.scrollLeft = 400;
  list.dispatchEvent(new Event('scroll'));
  expect(frame.dataset.more).toBe('start');
});
