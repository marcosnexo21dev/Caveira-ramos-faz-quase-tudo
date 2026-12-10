import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, version as viteVersion, type Plugin } from 'vite';

function threeDependencies(): Plugin | null {
  try {
    createRequire(import.meta.url).resolve('three');
    return null;
  } catch {
    const base = 'https://cdn.jsdelivr.net/npm/three@0.187.0/';
    const entry = base + 'build/three.module.js';
    return {
      name: 'original-scene-three-dependencies',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'three') return { id: entry, external: true };
        if (id.startsWith('three/addons/')) {
          return { id: base + 'examples/jsm/' + id.slice('three/addons/'.length), external: true };
        }
      },
      transformIndexHtml() {
        return [{
          tag: 'script',
          attrs: { type: 'importmap' },
          injectTo: 'head-prepend',
          children: JSON.stringify({ imports: { three: entry } }),
        }];
      },
    };
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), threeDependencies()],
  // Older Vite versions use esbuild, which can fail to enumerate a parent directory on Windows.
  optimizeDeps: process.platform === 'win32' && Number(viteVersion.split('.')[0]) < 8 ? {
    esbuildOptions: {
      plugins: [{
        name: 'resolve-local-dependency-files',
        setup(build) {
          build.onResolve({ filter: /^\.\.?\/.*\.m?js$/ }, (args) => {
            if (!/[\\/]node_modules[\\/]/.test(args.importer)) return;
            const file = resolve(args.resolveDir, args.path);
            if (existsSync(file)) return { path: file };
          });
        },
      }],
    },
  } : undefined,
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
