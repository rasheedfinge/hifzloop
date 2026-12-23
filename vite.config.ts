import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.CAPACITOR_BUILD === 'true' ? './' : '/hifzloop/',
  plugins: [react(), tailwindcss()],
});
