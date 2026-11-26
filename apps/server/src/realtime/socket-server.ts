// The Socket.IO server, as the services that emit reach it (design decision 12: no `io` set from outside). Nest creates
// it with the gateways, after the providers: the connection's gateway hands it over once, in its afterInit; a service
// that emits before that gets a clear error (or, for an event, nothing to send to: nobody can be connected yet).
import { Injectable, Module } from '@nestjs/common';
import type { Server } from 'socket.io';

@Injectable()
export class SocketServer {
  private server: Server | null = null;

  /** The server Nest made for the gateways (ConnectionGateway.afterInit), once. */
  attach(io: Server) {
    if (this.server && this.server !== io) throw new Error('The Socket.IO server is already attached.');
    this.server = io;
  }

  /** The server; an error before the gateways started. */
  get io(): Server {
    if (!this.server) {
      throw new Error('The Socket.IO server is used before the gateways started (ConnectionGateway.afterInit).');
    }
    return this.server;
  }

  /** The server, or null before the gateways started (an event emitted then reaches nobody). */
  get started(): Server | null { return this.server; }
}

/** One SocketServer for the whole application (Nest's modules are singletons). */
@Module({ providers: [SocketServer], exports: [SocketServer] })
export class SocketModule {}
