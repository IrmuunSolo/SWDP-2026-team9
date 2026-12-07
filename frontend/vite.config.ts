import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(async ({ command, mode }) => {
  const demo = command === 'serve' && mode === 'demo';
  const plugins: PluginOption[] = [react()];
  if (demo) {
    const { campusfindDemo } = await import('./demo/plugin');
    plugins.push(campusfindDemo());
  }
  return {
    plugins,
    server: {
      port: demo ? 15174 : 5173,
      strictPort: true,
      ...(demo
        ? { host: '127.0.0.1', cors: false }
        : { proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3000' } }),
    },
    optimizeDeps: { include: ['@campusfind/contracts'] },
    build: { commonjsOptions: { include: [/node_modules/, /packages[\\/]contracts/] } },
  };
});
