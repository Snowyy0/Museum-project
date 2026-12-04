import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage } from 'node:http';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function readBody (req: IncomingMessage): Promise<string>
{
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        let size = 0;
        req.on('data', (chunk: Buffer) => {
            size += chunk.length;
            if (size <= 8192) chunks.push(chunk);
        });
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
    });
}

type ServerHandler = (request: Request, apiKey: string | undefined) => Promise<Response>;

const API_ROUTES: Record<string, { file: string; exportName: string }> = {
    '/api/receptionist': { file: 'server/musea-receptionist.ts', exportName: 'receptionistResponse' },
    '/api/curator': { file: 'server/musea-curator.ts', exportName: 'curatorResponse' },
    '/api/adapt': { file: 'server/musea-adapt.ts', exportName: 'adaptResponse' }
};

/** Dev-only middleware so /api/* serverless handlers work locally with `npm run dev`. */
function museaApiDevPlugin (apiKey: string | undefined): Plugin
{
    return {
        name: 'musea-api-dev',
        configureServer (server)
        {
            server.middlewares.use(async (req, res, next) => {
                const pathname = (req.url ?? '').split('?')[0];
                const route = API_ROUTES[pathname];
                if (!route) { next(); return; }
                try
                {
                    const mod = await server.ssrLoadModule(fileURLToPath(new URL(`../../${route.file}`, import.meta.url)));
                    const handler = mod[route.exportName] as ServerHandler | undefined;
                    if (!handler) { next(); return; }
                    const host = req.headers.host ?? 'localhost:8080';
                    const headers = new Headers();
                    for (const [k, v] of Object.entries(req.headers))
                    {
                        if (typeof v === 'string') headers.set(k, v);
                        else if (Array.isArray(v)) headers.set(k, v.join(', '));
                    }
                    const method = req.method ?? 'GET';
                    const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req);
                    const webReq = new Request(`http://${host}${req.url ?? pathname}`, { method, headers, body });
                    const webRes = await handler(webReq, apiKey);
                    res.statusCode = webRes.status;
                    webRes.headers.forEach((value, key) => res.setHeader(key, value));
                    res.end(await webRes.text());
                }
                catch
                {
                    res.statusCode = 503;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ error: 'MODEL_UNAVAILABLE' }));
                }
            });
        }
    };
}

// One origin: every asset, font and script is bundled. No CDN, no remote font.
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, repoRoot, '');
    return {
        base: '/',
        plugins: [react(), museaApiDevPlugin(env.OPENROUTER_API_KEY)],
        server: { port: 8080, fs: { allow: [repoRoot] } },
        preview: { port: 8080 },
        build: {
            target: 'es2020',
            chunkSizeWarningLimit: 1600,
            rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
            minify: 'terser',
            terserOptions: { compress: { passes: 2 }, format: { comments: false } }
        }
    };
});
