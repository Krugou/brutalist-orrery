import { defineConfig } from 'vite';

// Emit a classic deferred script instead of an ES module, so the packaged
// wallpaper also runs from file:// (Lively's CefSharp player), where module
// scripts are blocked by CORS.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false, // iife output would otherwise inject the CSS from JS
    rollupOptions: { output: { format: 'iife' } },
  },
  plugins: [
    {
      name: 'classic-script',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler: (html) =>
          html
            .replace(/<script type="module" crossorigin/g, '<script defer')
            .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
      },
    },
  ],
});
