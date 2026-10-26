import path from 'path';
import { fileURLToPath } from 'url';

import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';
import tailwind from '@astrojs/tailwind';
import mdx from '@astrojs/mdx';
import partytown from '@astrojs/partytown';
import icon from 'astro-icon';
import compress from 'astro-compress';
import type { AstroIntegration } from 'astro';

import starlight from '@astrojs/starlight';
import nrpLogo from './src/assets/images/NRP_Horizontal_Logo.png.webp';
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
  outDir: 'public',
  publicDir: 'static',

  integrations: [
    mermaid({
      theme: 'forest',
      autoTheme: true,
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
      // Starlight 0.29 types `src` as string; the bundler swaps this import for
      // the hashed asset URL before the config runs.
      // Logo only: "NRP Documentation" next to a wordmark that already reads NRP
      // is the same name twice. `replacesTitle` keeps the title as the accessible
      // name of the header link instead of visible text.
      logo: { src: nrpLogo as unknown as string, alt: 'National Research Platform', replacesTitle: true },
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
      social: {
        gitlab: 'https://gitlab.nrp-nautilus.io/prp/nrp-site',
        matrix: 'https://element.nrp-nautilus.io/',
        slack: 'https://join.slack.com/t/nrp-chat/shared_invite/zt-3xv6t5l9d-kXX5j79CHQrrXMpfSyM5QQ',
      },
      editLink: {
        baseUrl: 'https://gitlab.nrp-nautilus.io/prp/nrp-site/-/tree/main',
      },
      sidebar: docsSidebar,
    }),
    tailwind({
      // The integration's applyBaseStyles injects `@tailwind base/components/utilities`
      // into EVERY page via injectScript('page-ssr'), which put ~90 KB of marketing CSS
      // on all 147 Starlight docs routes that never used it. Marketing pages get Tailwind
      // from `~/assets/styles/tailwind.css`, imported by src/layouts/Layout.astro, which
      // every page under src/pages/ funnels through -- so turning this off scopes Tailwind
      // to the marketing site and leaves /documentation on Starlight's own styles.
      // See DESIGN.md section 11.
      applyBaseStyles: false,
    }),
    sitemap(),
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
    astrowind({
      config: './src/config.yaml',
    }),
    vue({ appEntrypoint: '/src/pages/_app' }),
  ],

  image: {
    domains: ['cdn.pixabay.com', 'media.nrp.ai', 'nrp.ai'],
  },

  markdown: {
    remarkPlugins: [readingTimeRemarkPlugin],
    rehypePlugins: [responsiveTablesRehypePlugin, lazyImagesRehypePlugin],
  },

  vite: {
    resolve: {
      alias: {
        '~': path.resolve(__dirname, './src'),
      },
    },
  },
});
