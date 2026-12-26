import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/sim/**/*.test.ts', 'tests/server/**/*.test.ts'], testTimeout: 60000 } });
