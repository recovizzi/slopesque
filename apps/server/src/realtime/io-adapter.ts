// Socket.IO with the allowed origins (realtime-sync): the extension's pages (chrome-extension://<id> listed in
// ALLOWED_ORIGINS; Firefox gives each install its own moz-extension:// origin, so those pass and the code decides).
// On the published books' host (add-book-app) there is no socket: its requests go past Socket.IO, to the books host's
// handler (a 404), and an upgrade there is refused with a 404.
import type { IncomingMessage, Server as HttpServer, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions, Socket } from 'socket.io';

import { originAllowed } from '@slopesque/shared';

/** Each module's gateway listens to the connections, and to each socket's disconnection (refactor-architecture):
 *  more listeners than Node's default 10, which it would report as a leak. */
const LISTENERS = 50;

type OnRequest = (req: IncomingMessage, res: ServerResponse) => void;
type OnUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => void;

export class SlopesqueIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly allowed: string[],
    private readonly isBooksHost: (host: string | undefined) => boolean = () => false,
  ) {
    super(app);
  }
  override createIOServer(port: number, options?: Partial<ServerOptions>) {
    const http = this.httpServer as HttpServer | undefined;
    const app = http ? (http.listeners('request') as OnRequest[]) : [];
    const server: Server = super.createIOServer(port, {
      ...options,
      serveClient: false,
      maxHttpBufferSize: 64 * 1024, // intents are small; pictures go over HTTP
      cors: {
        origin: (o: string | undefined, cb: (e: Error | null, ok?: boolean) => void) =>
          cb(null, originAllowed(this.allowed, o)),
      },
    } as ServerOptions);
    if (http) this.keepOffBooksHost(http, app);
    server.sockets.setMaxListeners(LISTENERS);
    server.on('connection', (s: Socket) => s.setMaxListeners(LISTENERS)); // before the gateways' listeners
    return server;
  }

  /** The books host's requests to the application's own listeners (Socket.IO's skipped), its upgrades refused. */
  private keepOffBooksHost(http: HttpServer, app: OnRequest[]) {
    const io = http.listeners('request') as OnRequest[];
    const upgrades = http.listeners('upgrade') as OnUpgrade[];
    http.removeAllListeners('request');
    http.removeAllListeners('upgrade');
    http.on('request', (req: IncomingMessage, res: ServerResponse) => {
      for (const l of this.isBooksHost(req.headers.host) ? app : io) l.call(http, req, res);
    });
    http.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      if (!this.isBooksHost(req.headers.host)) for (const l of upgrades) l.call(http, req, socket, head);
      else socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    });
  }
}
