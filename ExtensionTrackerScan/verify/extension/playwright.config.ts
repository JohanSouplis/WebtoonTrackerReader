import { defineConfig } from '@playwright/test';

process.env['PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS'] = '1';

export default defineConfig({
  testDir: '.',
  testMatch: '*.journey.ts',
  outputDir: '../.results/extension',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 90000,
  reporter: [['list'], ['./verified.reporter.mjs']],
  expect: { timeout: 20000 },
});
