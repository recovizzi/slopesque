// The WebSocket entry (openspec: realtime-sync): the code checked at the handshake, « hello » once accepted, the room
// left at the disconnection. The intents are each module's gateway, on the same server (Nest shares it between the
// gateways of one port and path), run by the IntentRunner.
import { Inject, Logger } from '@nestjs/common';
import {
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  WebSocketGateway,
} from '@nestjs/websockets';
import {
  handshakeSchema,
  isInsecureUrl,
  PROTOCOL_VERSION,
  protocolMinimum,
  versionBelow,
  type ConnectRefusal,
  type Hello,
  type ServerVersions,
} from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { AccountsService } from '../accounts/accounts.service.js';
import { BooksConfig } from '../books/books-config.js';
import { RoomHub } from '../rooms/hub/room-hub.service.js';
import { clientIp } from './client-ip.js';
import { SERVER_PACKAGE, type ServerPackage } from './server-package.js';
import { SocketServer } from './socket-server.js';
import type { AppServer, AppSocket } from './socket-types.js';

@WebSocketGateway()
export class ConnectionGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly log = new Logger('Temps réel');

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(SERVER_PACKAGE) private readonly pkg: ServerPackage,
    private readonly accounts: AccountsService,
    private readonly hub: RoomHub,
    private readonly sockets: SocketServer,
    private readonly books: BooksConfig,
  ) {}

  /** The server's version (its package) and its protocol's, the oldest extension it accepts, where to get the latest. */
  versions(): ServerVersions {
    return {
      version: this.pkg.version,
      protocol: PROTOCOL_VERSION,
      minExtension: this.env.MIN_EXTENSION_VERSION ?? this.pkg.slopesque?.minExtension ?? '0.1.0',
      downloadUrl: this.env.EXTENSION_DOWNLOAD_URL,
    };
  }

  afterInit(io: AppServer) {
    this.sockets.attach(io);
    io.use(async (socket, next) => {
      const fail = (reason: ConnectRefusal['reason'], more: Omit<ConnectRefusal, 'reason'> = {}) =>
        next(Object.assign(new Error(reason), { data: { reason, ...more } satisfies ConnectRefusal }));
      const h = handshakeSchema.safeParse(socket.handshake.auth);
      if (!h.success) return fail('code');
      const versions = this.versions();
      // an extension older than the server accepts (or one that says no version: before versioning) is sent to update
      if (!h.data.version || versionBelow(h.data.version, versions.minExtension)) {
        return fail('outdated', { ...versions, extensionVersion: h.data.version ?? null });
      }
      // another protocol, said with this server's: an older extension is named a minimum it doesn't have (its page
      // reads « il demande la … »); a newer one sees that this server is behind (« Le serveur n'est pas encore à jour »)
      if (h.data.protocol < PROTOCOL_VERSION) {
        return fail('protocol', { ...versions, minExtension: protocolMinimum(h.data.version, versions.minExtension) });
      }
      if (h.data.protocol > PROTOCOL_VERSION) return fail('protocol', versions);
      const ip = clientIp(socket.handshake.headers, socket.handshake.address, this.env.TRUST_PROXY);
      try {
        const r = await this.accounts.authenticate(h.data.code, ip);
        if ('reason' in r) return fail(r.reason);
        socket.data = { account: r.account, ip, roomId: null };
        next();
      } catch (e) {
        this.log.error(`connexion refusée : ${(e as Error).message}`);
        fail('server');
      }
    });
  }

  handleConnection(socket: AppSocket) {
    const data = socket.data;
    if (!data?.account) return;
    const hello: Hello = {
      account: this.accounts.view(data.account),
      serverTime: Date.now(),
      insecure: isInsecureUrl(this.env.PUBLIC_URL),
      server: this.versions(),
      books: this.books.hosting(),
    };
    socket.emit('hello', hello);
  }

  handleDisconnect(socket: AppSocket) {
    if (socket.data?.account) this.hub.leave(socket);
  }
}
