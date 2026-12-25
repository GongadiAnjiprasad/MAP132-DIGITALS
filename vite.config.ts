import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const nonBlockingStyles = {
  name: 'map132-non-blocking-styles',
  transformIndexHtml: {
    order: 'post' as const,
    handler(html: string) {
      return html.replace(
        /<link rel="stylesheet" crossorigin href="([^"]+\.css)">/g,
        (_match, href: string) =>
          `<link rel="preload" as="style" href="${href}" crossorigin onload="this.onload=null;this.rel='stylesheet'"><noscript><link rel="stylesheet" href="${href}" crossorigin></noscript>`,
      );
    },
  },
};

export default defineConfig({
  server: { allowedHosts: true },
  plugins: [react(), nonBlockingStyles],
  build: { outDir: 'dist' },
});
