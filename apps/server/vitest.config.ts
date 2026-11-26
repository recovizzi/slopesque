import { defineConfig } from 'vitest/config';

// test/*.test.ts each start a real server on the same database: one after the other. test/core/*.test.ts build the
// core's providers with @nestjs/testing (no database, no server): Nest's injection reads the decorators' metadata,
// so the transform emits it as tsc does (experimentalDecorators, emitDecoratorMetadata).
export default defineConfig({
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: true } },
  test: { fileParallelism: false },
});
