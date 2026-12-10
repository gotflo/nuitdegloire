import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://nuitdegloire.vasesdhonneurchicoutimi.org',
  output: 'static',
  build: {
    // /infos-pratiques.html, servi sans extension par public/.htaccess
    format: 'file',
    assets: '_assets',
  },
  compressHTML: true,
  vite: {
    build: { assetsInlineLimit: 0 },
  },
});
