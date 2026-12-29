import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiOrigin = env.VITE_API_URL ? new URL(env.VITE_API_URL).origin : undefined;

  return {
    plugins: [react()],
    base: process.env.VERCEL ? '/' : '/Vashi-street/',
    server: {
      host: '0.0.0.0',
      port: 8776,
      proxy: apiOrigin ? {
        '/api': {
          target: apiOrigin,
          changeOrigin: true,
          secure: true,
        },
      } : undefined,
    },
  };
});
