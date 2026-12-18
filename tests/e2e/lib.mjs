// What every suite imports: the checks and waits (wait.mjs), the server (server.mjs), the browsers and screenshots
// (player.mjs).
export * from './wait.mjs';
export * from './server.mjs';
export * from './player.mjs';

/** Chromium's flags for WebGL with no GPU (headless): SwiftShader through ANGLE, allowed although it is slow. */
export const SOFT_GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
