import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';


export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^@dsaslate\/foundation-client$/, replacement: fileURLToPath(new URL('../packages/foundation-client/src/index.ts', import.meta.url)) },
      { find: /^@dsaslate\/ui$/, replacement: fileURLToPath(new URL('../packages/ui/src/index.ts', import.meta.url)) },
      { find: /^@dsaslate\/ui\/(.+\.css)$/, replacement: fileURLToPath(new URL('../packages/ui/src/', import.meta.url)) + '$1' },
    ],
  },
});
