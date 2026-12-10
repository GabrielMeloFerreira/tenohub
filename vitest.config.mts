import path from 'node:path'
import { defineConfig } from 'vitest/config'

const root = import.meta.dirname

/*
 * Testes unitários rodam sempre. Os de integração (Server Actions contra Postgres de
 * verdade) só rodam com TEST_DATABASE_URL definida — ver README, seção "Testes".
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
      // `server-only` lança erro fora do bundle de servidor do Next; nos testes é vazio.
      'server-only': path.resolve(root, 'test/empty-module.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    setupFiles: ['test/setup.ts'],
    // Os testes de integração compartilham o banco: um arquivo por vez.
    fileParallelism: false,
    env: {
      DATABASE_URL: testDatabaseUrl ?? 'postgres://not-configured@localhost:5432/none',
    },
  },
})
