import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base:
    process.env.VITE_BASE_PATH ??
    (mode === 'development' ? '/' : '/Galaxy-Generator-v2/'),
}));
