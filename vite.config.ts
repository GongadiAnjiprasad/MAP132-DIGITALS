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
  build: {
    outDir: 'dist',
    // The worker serves /assets/* with immutable caching, so splitting the stable
    // runtime out of the app chunk means a content change only re-downloads the app.
    chunkSizeWarningLimit: 760,
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react-vendor';
          if (id.includes('lucide-react')) return 'icons';
          return 'vendor';
        },
      },
    },
  },
});
