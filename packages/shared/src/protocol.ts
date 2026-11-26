// The WebSocket protocol (Socket.IO) between the panel and the server (openspec: realtime-sync), split by domain in
// protocol/. The client sends intents, validated with zod on the server; the server answers by acknowledgements and
// sends the room's full state, then numbered events. A client that sees a gap in the numbers asks for the full state.
export * from './protocol/index.js';
