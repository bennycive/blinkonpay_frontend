import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The browser talks to one origin; Vite forwards API calls to the Pay backend in development.
const api = process.env.PAY_API_URL ?? 'http://127.0.0.1:8090';

export default defineConfig({
  plugins: [react()],
  server: {
    // use the same host name as BlinqOn Gate (127.0.0.1), so that one sign-in serves both
    host: '127.0.0.1',
    port: Number(process.env.PORT ?? 5180),
    strictPort: true,
    proxy: {
      '/dashboard-api': api,
      '/public/v1': api,
      '/v1': api,
    },
  },
});
