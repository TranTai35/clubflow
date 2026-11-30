import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The front end calls relative /api paths only. Both the dev server and
// `vite preview` forward them to the API on port 3001: the PA#3 mock now,
// the PA#4 Express server later.
const proxy = {
  '/api': { target: 'http://localhost:3001', changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});
