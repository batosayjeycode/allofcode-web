// @ts-check
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { site } from './src/data/site.ts';

/**
 * Extra sources whose edits change a page's content, besides its own page file.
 * @type {Record<string, string[]>}
 */
const extraSources = {
  '/': ['src/components/home', 'src/data/tools.ts'],
  '/tools/': ['src/components/tools/ToolCard.astro', 'src/data/tools.ts'],
};

/**
 * Last commit date of a page's sources, for the sitemap's <lastmod>. Needs the full
 * git history (CI checks out with fetch-depth: 0); returns undefined without git.
 * @param {string} url
 * @returns {string | undefined}
 */
function lastModified(url) {
  const path = new URL(url).pathname;
  const page = path === '/' ? 'src/pages/index.astro' : `src/pages${path.slice(0, -1)}.astro`;
  const sources = [
    existsSync(page) ? page : `src/pages${path}index.astro`,
    ...(extraSources[path] ?? []),
  ];
  try {
    const date = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...sources], {
      encoding: 'utf8',
    }).trim();
    return date || undefined;
  } catch {
    return undefined;
  }
}

export default defineConfig({
  // Canonical origin (src/data/site.ts). Canonical URLs, sitemap and JSON-LD use it.
  site: site.url,
  // One URL per page: /tools/ (directory style). Cloudflare Pages redirects /tools -> /tools/.
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // The CSS is small (~7 KB gzipped); inlining it removes render-blocking requests.
    inlineStylesheets: 'always',
  },
  output: 'static',
  compressHTML: true,
  integrations: [
    sitemap({
      // 404 is not an indexable page.
      filter: (page) => !page.includes('/404'),
      serialize: (item) => ({ ...item, lastmod: lastModified(item.url) }),
    }),
  ],
  prefetch: false,
  vite: {
    build: {
      // Emit scripts as files instead of inlining them, so the CSP can stay
      // `script-src 'self'` with no 'unsafe-inline' (see public/_headers).
      assetsInlineLimit: 0,
    },
  },
});
