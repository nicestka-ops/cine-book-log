import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'local-api-search-middleware',
      configureServer(server) {
        server.middlewares.use('/api/search', async (req, res) => {
          try {
            const url = new URL(req.url || '', 'http://localhost');
            const category = url.searchParams.get('category') || 'movie';
            const q = url.searchParams.get('q') || '';
            // @ts-expect-error local JS serverless module
            const { handleMediaSearchRequest } = await import('./api/search.js');
            const result = await handleMediaSearchRequest(category, q);
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.statusCode = 200;
            res.end(JSON.stringify(result));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.statusCode = 500;
            res.end(
              JSON.stringify({
                candidates: [],
                providerLabel: 'メディア検索API',
                errorMessage: err instanceof Error ? err.message : '検索エラー',
              })
            );
          }
        });
      },
    },
  ],
});
