import { defineConfig } from '@playwright/test';

// Component tests run in a real browser (native <dialog>, shadow DOM, CSS) without a web server:
// the spec serves dist/ through page.route(). Set PLAYWRIGHT_CHANNEL to use an installed browser
// (chrome, msedge) instead of Playwright's own download.
export default defineConfig({
    testDir: '.',
    testMatch: '*.spec.ts',
    fullyParallel: true,
    reporter: 'list',
    use: { channel: process.env.PLAYWRIGHT_CHANNEL }
});
