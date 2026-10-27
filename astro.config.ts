import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { defineConfig } from 'astro/config';

import { unified } from '@astrojs/markdown-remark';

import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import partytown from '@astrojs/partytown';
import icon from 'astro-icon';
import compress from 'astro-compress';
import type { AstroIntegration } from 'astro';

import starlight from '@astrojs/starlight';
import starlightLlmsTxt from 'starlight-llms-txt';
import { docsSidebar } from './src/data/docs-sidebar';

import astrowind from './vendor/integration';

import mermaid from 'astro-mermaid';

import { readingTimeRemarkPlugin, responsiveTablesRehypePlugin, lazyImagesRehypePlugin } from './src/utils/frontmatter';

import vue from '@astrojs/vue';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const hasExternalScripts = false;
const whenExternalScripts = (items: (() => AstroIntegration) | (() => AstroIntegration)[] = []) =>
  hasExternalScripts ? (Array.isArray(items) ? items.map((item) => item()) : [items()]) : [];

export default defineConfig({
  output: 'static',
  // Astro 7 defaults to 'jsx', which drops the space between a line ending in
  // text and a line starting with an inline tag ("hostnames like<code>") all
  // over the marketing pages. `true` is the lossless whitespace removal Astro 4
  // did.
  compressHTML: true,
  outDir: 'public',
  publicDir: 'static',

  integrations: [
    mermaid({
      theme: 'forest',
      autoTheme: true,
    }),
    sitemap(),
    // Ahead of Starlight: it sets `site`, `base` and `trailingSlash` from
    // src/config.yaml, and Starlight snapshots `trailingSlash` during its own
    // setup, so listed later it saw the default and put a trailing slash on every
    // docs canonical URL. After `sitemap()`: its build:done hook adds the
    // `Sitemap:` line to robots.txt only once sitemap-index.xml exists, and hooks
    // run in this order.
    astrowind({
      config: './src/config.yaml',
    }),
    starlight({
      disable404Route: true,
      favicon: '/favicon.ico',
      // "NRP" is the platform, "Nautilus" is the cluster it runs on; the two must
      // never be merged into a compound name. See DESIGN.md §12.
      title: 'NRP Documentation',
      // The brand faces and ramp reach the docs surface through --sl-* token
      // overrides in customCss (DESIGN.md §11); the logo finishes the header so
      // the docs read as the same project as nrp.ai instead of a separate one.
      // Logo only: "NRP Documentation" next to a wordmark that already reads NRP
      // is the same name twice. `replacesTitle` keeps the title as the accessible
      // name of the header link instead of visible text.
      logo: {
        src: './src/assets/images/NRP_Horizontal_Logo.png.webp',
        alt: 'National Research Platform',
        replacesTitle: true,
      },
      // Surfaces a per-page freshness signal, so a page describing a component
      // that is still rolling out is visibly dated rather than silently stale.
      lastUpdated: true,
      head: [
        {
          tag: 'script',
          attrs: {
            defer: true,
            'data-domain': 'nrp.ai',
            src: 'https://nrp-site-analytics.nrp-nautilus.io/js/script.file-downloads.hash.outbound-links.pageview-props.tagged-events.js',
          },
        },
        {
          tag: 'script',
          content:
            'window.plausible = window.plausible || function() { (window.plausible.q = window.plausible.q || []).push(arguments) }',
        },
      ],
      customCss: ['/src/content/docs/Documentation/styles/extra.css'],
      components: {
        Footer: './src/components/DocsFooter.astro',
        // Renders the admindocs section label that used to be pasted into each
        // page as a `:::caution` block.
        PageTitle: './src/components/DocsPageTitle.astro',
        Search: './src/components/DocsSearch.astro',
      },
      social: [
        { icon: 'gitlab', label: 'GitLab', href: 'https://gitlab.nrp-nautilus.io/prp/nrp-site' },
        { icon: 'matrix', label: 'Matrix', href: 'https://element.nrp-nautilus.io/' },
        {
          icon: 'slack',
          label: 'Slack',
          href: 'https://join.slack.com/t/nrp-chat/shared_invite/zt-3xv6t5l9d-kXX5j79CHQrrXMpfSyM5QQ',
        },
      ],
      editLink: {
        baseUrl: 'https://gitlab.nrp-nautilus.io/prp/nrp-site/-/tree/main',
      },
      sidebar: docsSidebar,
      plugins: [
        // /llms.txt is the rules for AI assistants (src/data/llms-rules.md) plus
        // links to /llms-full.txt and /llms-small.txt, which carry the docs.
        // The rules appear only in /llms.txt; keep them in step with the policy
        // pages. `description` must stay one line: the plugin quotes only the
        // first.
        starlightLlmsTxt({
          description:
            'The National Research Platform (NRP) is an NSF-funded computing platform; Nautilus is its main Kubernetes cluster. This file gives AI assistants the rules for helping NRP users, then links to the NRP documentation as Markdown.',
          details: fs.readFileSync(path.resolve(__dirname, './src/data/llms-rules.md'), 'utf8').trim(),
          // Page IDs all start `documentation/`, so the default sort puts the
          // Admin Guide ahead of the User Guide. Follow the sidebar instead.
          promote: ['documentation', 'documentation/userdocs/start/**'],
          demote: ['documentation/admindocs/**'],
          // Dropped before conversion: Starlight's heading anchor links, which
          // would follow every heading as a `[Section titled "…"](#…)` line, and
          // the benchmark bar chart and colour key (ModelBenchmarkChart), which
          // flatten into bare numbers. The chart's exact-scores table stays.
          customSelectors: { all: ['.sl-anchor-link', '.mb-scroll', '.mb-legend'] },
        }),
      ],
    }),
    mdx(),
    icon({
      include: {
        tabler: ['*'],
        mdi: ['*'],
        'flat-color-icons': [
          'template',
          'gallery',
          'approval',
          'document',
          'advertising',
          'currency-exchange',
          'voice-presentation',
          'business-contact',
          'database',
        ],
      },
    }),
    ...whenExternalScripts(() =>
      partytown({
        config: { forward: ['dataLayer.push'] },
      })
    ),
    compress({
      CSS: true,
      HTML: {
        'html-minifier-terser': {
          removeAttributeQuotes: false,
        },
      },
      Image: false,
      JavaScript: true,
      SVG: false,
      Logger: 1,
    }),
    vue({ appEntrypoint: '/src/pages/_app' }),
  ],

  image: {
    domains: ['cdn.pixabay.com', 'media.nrp.ai', 'nrp.ai'],
  },

  // Tailwind (v3) runs as a PostCSS plugin from postcss.config.mjs; @astrojs/tailwind
  // stopped at Astro 5. Nothing injects Tailwind globally: marketing pages get it
  // from `~/assets/styles/tailwind.css`, imported by src/layouts/Layout.astro, which
  // every page under src/pages/ funnels through, so /documentation stays on
  // Starlight's own styles instead of carrying ~90 KB of marketing CSS on every
  // docs route. See DESIGN.md section 11.

  markdown: {
    // Astro 7 defaults to the Sätteri processor, which does not run remark/rehype
    // plugins. These (and Starlight's own) need the unified processor, which MDX
    // and the Starlight docs inherit.
    processor: unified({
      remarkPlugins: [readingTimeRemarkPlugin],
      rehypePlugins: [responsiveTablesRehypePlugin, lazyImagesRehypePlugin],
    }),
  },

  vite: {
    resolve: {
      alias: {
        '~': path.resolve(__dirname, './src'),
      },
    },
  },
});
