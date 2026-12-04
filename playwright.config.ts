import { defineConfig } from '@playwright/test';

const port = Number(process.env.PLAYWRIGHT_PORT ?? 4380);
const host = 'http://127.0.0.1:';

export default defineConfig({
    testDir: './tests',
    testMatch: '**/*.spec.ts',
    use: {
        baseURL: host + port,
        channel: process.env.PLAYWRIGHT_CHANNEL,
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
    },
    workers: 2,
    webServer: [
        {
            command: 'npm run preview -w @musea/web -- --host 127.0.0.1 --port ' + port + ' --strictPort',
            url: host + port,
            reuseExistingServer: !process.env.CI
        },
        {
            command: 'npm run dev -w @musea/web -- --host 127.0.0.1 --port ' + (port + 1) + ' --strictPort',
            url: host + (port + 1),
            reuseExistingServer: !process.env.CI
        }
    ]
});
