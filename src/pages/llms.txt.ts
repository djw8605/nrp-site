import type { APIRoute } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import rules from '~/data/llms-rules.md?raw';
import { docsSidebar } from '~/data/docs-sidebar';
import { mdxToMarkdown } from '~/utils/llms-txt';

// /llms.txt: the rules for AI assistants (src/data/llms-rules.md), then every
// docs page as Markdown, in sidebar order. Pages missing from the sidebar
// follow at the end.

type SidebarItem = (typeof docsSidebar)[number];
type Page = { entry: CollectionEntry<'docs'>; section: string };

const slugOf = (link: string) => link.replace(/^\/+|\/+$/g, '');

function walk(items: SidebarItem[], trail: string[], visit: (link: string, label: string, trail: string[]) => void) {
  for (const item of items) {
    if (typeof item === 'string') visit(item, item, trail);
    else if ('link' in item && item.link) visit(item.link, item.label, trail);
    else if ('slug' in item && item.slug) visit(item.slug, item.label ?? item.slug, trail);
    else if ('items' in item && item.items) walk(item.items as SidebarItem[], [...trail, item.label], visit);
  }
}

export const GET: APIRoute = async ({ site }) => {
  const origin = (site?.origin ?? 'https://nrp.ai').replace(/\/$/, '');
  const entries = (await getCollection('docs')).filter((e) => !e.data.draft);
  const bySlug = new Map<string, CollectionEntry<'docs'>>(entries.map((e) => [e.id, e]));
  const models = (await getCollection('models')).map((m) => m.data).sort((a, b) => a.sortOrder - b.sortOrder);

  const pages: Page[] = [];
  const external: string[] = [];
  walk(docsSidebar, [], (link, label, trail) => {
    if (/^https?:\/\//.test(link)) {
      external.push(`- [${label}](${link}) (${trail.join(' > ')})`);
      return;
    }
    const entry = bySlug.get(slugOf(link));
    if (entry && !pages.some((p) => p.entry === entry)) pages.push({ entry, section: trail.join(' > ') });
  });
  for (const entry of entries) {
    if (!pages.some((p) => p.entry === entry)) pages.push({ entry, section: 'Not in the sidebar' });
  }

  const url = (e: CollectionEntry<'docs'>) => `${origin}/${e.id}/`;
  const out: string[] = [rules.trim(), '', '## Contents', ''];
  for (const { entry } of pages) {
    const d = entry.data.description;
    out.push(`- [${entry.data.title}](${url(entry)})${d ? `: ${d}` : ''}`);
  }
  if (external.length) out.push('', 'External material linked from the sidebar:', '', ...external);
  out.push('', '## Documentation');
  for (const { entry, section } of pages) {
    out.push('', '---', '', `# ${entry.data.title}`, '', `- URL: ${url(entry)}`);
    if (section) out.push(`- Section: ${section}`);
    if (entry.data.description) out.push(`- Description: ${entry.data.description}`);
    out.push('', mdxToMarkdown(entry.body ?? '', { site: origin, models }));
  }

  return new Response(out.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
