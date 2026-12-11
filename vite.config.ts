import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// versão mostrada no perfil: commit + hora da montagem, muda a cada publicação
function commit() {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev';
  }
}

export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    'import.meta.env.VITE_COMMIT': JSON.stringify(commit()),
    'import.meta.env.VITE_BUILT_AT': JSON.stringify(new Date().toISOString()),
  },
});
