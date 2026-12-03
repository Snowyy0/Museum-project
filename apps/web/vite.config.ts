import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

// One origin: every asset, font and script is bundled. No CDN, no remote font.
export default defineConfig({
    base: '/',
    plugins: [react()],
    server: { port: 8080, fs: { allow: [repoRoot] } },
    preview: { port: 8080 },
    build: {
        target: 'es2020',
        chunkSizeWarningLimit: 1600,
        rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
        minify: 'terser',
        terserOptions: { compress: { passes: 2 }, format: { comments: false } }
    }
});
