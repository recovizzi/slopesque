// @vitest-environment happy-dom
// A refusal for the extension's version, both ways (openspec: update-protocol-v2, decision 7; realtime-sync): the
// server's refusal through the real connection code (net.ts, Socket.IO mocked), then the page it leads to — « Mets
// l'extension à jour » when the extension is behind, « Le serveur n'est pas encore à jour » when the server is — and no
// retry on its own: the connection is closed, only « Réessayer » opens another one.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { PROTOCOL_VERSION, RELEASES_URL } from '@slopesque/shared';
import { connect } from '../net';
import { useStore } from '../store';
import { FatalPage } from './FatalPage';

type Handler = (data: unknown) => void;
interface FakeSocket {
  handlers: Map<string, Handler>;
  close: ReturnType<typeof vi.fn>;
}
const sockets: FakeSocket[] = [];
vi.mock('socket.io-client', () => ({
  io: () => {
    const s: FakeSocket = { handlers: new Map(), close: vi.fn() };
    sockets.push(s);
    return { on: (ev: string, f: Handler) => s.handlers.set(ev, f), close: s.close };
  },
}));

const DOWNLOAD = 'https://example.test/releases/latest';
/** The server refuses the connection, as Socket.IO hands its `data` to the client. */
const refuse = (data: Record<string, unknown>) =>
  act(() => sockets.at(-1)!.handlers.get('connect_error')!(Object.assign(new Error(String(data.reason)), { data })));

beforeEach(() => {
  sockets.length = 0;
  useStore.setState({
    device: { ...useStore.getState().device, code: 'CODE-TEST', server: 'https://slopesque.example.test' },
    fatal: null,
    versions: null,
    conn: 'idle',
  });
  connect();
});

const page = () => render(<FatalPage onCode={() => {}} />);

test('a server of an older protocol: « Le serveur n’est pas encore à jour », its version, no download link', () => {
  refuse({
    reason: 'protocol',
    version: '0.2.0',
    protocol: PROTOCOL_VERSION - 1,
    minExtension: '0.2.0',
    downloadUrl: DOWNLOAD,
  });
  expect(useStore.getState().fatal).toBe('protocol');
  expect(sockets[0]!.close).toHaveBeenCalled(); // refused for good: no reconnection on its own
  page();
  expect(screen.getByRole('heading', { name: "Le serveur n'est pas encore à jour" })).toBeTruthy();
  expect(screen.getByText(/plus récente que le serveur, en version 0\.2\.0/)).toBeTruthy();
  expect(screen.getByText(/Un admin du serveur doit le mettre à jour/)).toBeTruthy();
  expect(screen.queryByText("Mets l'extension à jour")).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
  // « Réessayer »: one new attempt, on demand
  fireEvent.click(screen.getByRole('button', { name: /Réessayer/ }));
  expect(sockets).toHaveLength(2);
  expect(useStore.getState().fatal).toBeNull();
});

test('the published 0.1.0 server refuses without its protocol: the 1, older than this extension’s', () => {
  refuse({ reason: 'protocol', version: '0.1.0', minExtension: '0.1.0', downloadUrl: DOWNLOAD });
  expect(useStore.getState().versions?.protocol).toBe(1);
  page();
  expect(screen.getByRole('heading', { name: "Le serveur n'est pas encore à jour" })).toBeTruthy();
});

test('a server of a newer protocol, or an extension older than it accepts: « Mets l’extension à jour »', () => {
  refuse({
    reason: 'protocol',
    version: '0.3.0',
    protocol: PROTOCOL_VERSION + 1,
    minExtension: '0.3.0',
    downloadUrl: DOWNLOAD,
  });
  expect(sockets[0]!.close).toHaveBeenCalled();
  page();
  expect(screen.getByRole('heading', { name: "Mets l'extension à jour" })).toBeTruthy();
  expect(screen.getByText(/il demande la 0\.3\.0 ou plus récente/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /Télécharger la dernière version/ }).getAttribute('href')).toBe(DOWNLOAD);
  cleanup();
  connect();
  refuse({
    reason: 'outdated',
    version: '0.3.0',
    protocol: PROTOCOL_VERSION,
    minExtension: '0.3.0',
    downloadUrl: DOWNLOAD,
  });
  page();
  expect(screen.getByRole('heading', { name: "Mets l'extension à jour" })).toBeTruthy();
});

test('an extension too old for a server that names no download address: the latest release', () => {
  refuse({ reason: 'outdated' });
  expect(useStore.getState().versions).toBeNull();
  page();
  expect(screen.getByRole('heading', { name: "Mets l'extension à jour" })).toBeTruthy();
  expect(screen.getByRole('link', { name: /Télécharger la dernière version/ }).getAttribute('href')).toBe(RELEASES_URL);
});
