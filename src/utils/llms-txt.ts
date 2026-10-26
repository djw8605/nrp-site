import type { CollectionEntry } from 'astro:content';
import { BENCHMARK_METRICS, BENCHMARK_SOURCE, MODEL_BENCHMARKS } from '~/data/model-benchmarks';
import { nodeCapabilities, portText } from '~/data/node-ports';

/**
 * Turns the MDX source of a docs page into plain Markdown for /llms.txt:
 * imports, exports and styles go, Starlight and site components become text,
 * and root-relative links become absolute. Fenced code is copied untouched.
 */

type Model = CollectionEntry<'models'>['data'];

export interface LlmsContext {
  /** Site origin without a trailing slash, e.g. https://nrp.ai */
  site: string;
  /** Every model, sorted by sortOrder. */
  models: Model[];
}

const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;

interface Tag {
  name: string;
  closing: boolean;
  selfClosing: boolean;
  attrs: Record<string, string>;
  raw: string;
  /** Text after the tag's `>` on its last line. */
  rest: string;
}

/** Reads a JSX tag that starts at lines[start] and may span lines. */
function readTag(lines: string[], start: number): { tag: Tag; end: number } | null {
  let text = '';
  let quote: string | null = null;
  let depth = 0;
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const from = i === start ? line.indexOf('<') : 0;
    for (let j = from; j < line.length; j++) {
      const c = line[j];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'" || c === '`') {
        quote = c;
      } else if (c === '{') {
        depth++;
      } else if (c === '}') {
        depth--;
      } else if (c === '>' && depth === 0) {
        text += line.slice(from, j + 1);
        return { tag: parseTag(text, line.slice(j + 1)), end: i };
      }
    }
    text += line.slice(from) + '\n';
  }
  return null;
}

function parseTag(raw: string, rest: string): Tag {
  const closing = raw.startsWith('</');
  const selfClosing = raw.endsWith('/>');
  const name = /^<\/?([A-Za-z][\w.]*)/.exec(raw)?.[1] ?? '';
  const attrs: Record<string, string> = {};
  const body = raw.slice(raw.indexOf(name) + name.length, selfClosing ? -2 : -1);
  let i = 0;
  while (i < body.length) {
    const m = /\s*([A-Za-z_][\w:.-]*)\s*(=\s*)?/y;
    m.lastIndex = i;
    const hit = m.exec(body);
    if (!hit || hit[0] === '') break;
    i = m.lastIndex;
    if (!hit[2]) {
      attrs[hit[1]] = 'true';
      continue;
    }
    const open = body[i];
    if (open === '"' || open === "'") {
      const close = body.indexOf(open, i + 1);
      attrs[hit[1]] = body.slice(i + 1, close);
      i = close + 1;
    } else if (open === '{') {
      let depth = 0;
      let j = i;
      for (; j < body.length; j++) {
        if (body[j] === '{') depth++;
        else if (body[j] === '}' && --depth === 0) break;
      }
      attrs[hit[1]] = body.slice(i + 1, j);
      i = j + 1;
    } else {
      break;
    }
  }
  return { name, closing, selfClosing, attrs, raw, rest };
}

/** Applies `fn` to the text outside inline code spans. */
function outsideCode(line: string, fn: (s: string) => string): string {
  return line
    .split(/(`+[^`]*`+)/)
    .map((part, i) => (i % 2 ? part : fn(part)))
    .join('');
}

function absolutize(s: string, site: string): string {
  return s
    .replace(/\]\(\/(?!\/)/g, `](${site}/`)
    .replace(/\b(href|src)="\/(?!\/)/g, `$1="${site}/`)
    .replace(/^(\s*\[[^\]]+\]:\s*)\/(?!\/)/, `$1${site}/`);
}

function inline(line: string, site: string): string {
  return outsideCode(line, (s) =>
    absolutize(
      s
        .replace(/<Badge\s+text="([^"]*)"[^>]*\/>/g, '`$1`')
        .replace(/<a\s[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)')
        .replace(/<\/?(b|strong)>/g, '**')
        .replace(/<\/?(div|span|p)(\s[^>]*)?>/g, ''),
      site
    )
  );
}

const fmt = (n?: number | null) => (n == null ? '—' : n.toLocaleString('en-US'));

function inputs(m: Model): string {
  if (!m.badges.multimodal) return 'text';
  return ['text', ...(m.multimodalKinds ?? ['multimodal'])].join(', ');
}

function modelMatrix(models: Model[]): string[] {
  const rows = models
    .filter((m) => m.status !== 'deprecated')
    .map(
      (m) =>
        `| \`${m.id}\` | ${m.status} | ${m.parameters ?? '—'} | ${fmt(m.contextTokens)} | ` +
        `${m.badges.tool ? 'yes' : 'no'} | ${m.badges.reasoning ? 'yes' : 'no'} | ${inputs(m)} |`
    );
  return [
    '| Model | Status | Parameters | Context (tokens) | Tool calling | Reasoning | Inputs |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
  ];
}

function benchmarks(): string[] {
  const head = BENCHMARK_METRICS.map((b) => `${b.label} (${b.subtitle})`);
  const rows = MODEL_BENCHMARKS.map(
    (b) => `| \`${b.modelId}\` | ${BENCHMARK_METRICS.map((m) => b[m.key] ?? '—').join(' | ')} |`
  );
  return [
    `| Model | ${head.join(' | ')} |`,
    `| --- | ${head.map(() => '---').join(' | ')} |`,
    ...rows,
    '',
    `Source: [${BENCHMARK_SOURCE.name}](${BENCHMARK_SOURCE.url})`,
  ];
}

function modelCard(m: Model): string[] {
  const caps = [
    m.badges.tool && 'tool calling',
    m.badges.reasoning && 'reasoning',
    m.badges.multimodal && `multimodal (${(m.multimodalKinds ?? []).join(', ') || 'yes'})`,
    m.badges.research && 'active research workload',
  ].filter(Boolean);
  const out = [`### ${m.displayName}`, '', m.summary, ''];
  out.push(`- API model name: \`${m.id}\``);
  out.push(`- Upstream: [${m.huggingfaceId}](${m.huggingfaceUrl})`);
  out.push(`- Status: ${m.status}`);
  if (caps.length) out.push(`- Capabilities: ${caps.join(', ')}`);
  if (m.contextTokens) out.push(`- Context: ${fmt(m.contextTokens)} tokens`);
  if (m.parameters) out.push(`- Parameters: ${m.parameters}`);
  if (m.quantization) out.push(`- Quantization: ${m.quantization}`);
  if (m.disableReasoningSnippet) out.push(`- Disable reasoning: \`${m.disableReasoningSnippet}\``);
  if (m.enableReasoningSnippet) out.push(`- Enable reasoning: \`${m.enableReasoningSnippet}\``);
  if (m.reasoningEffortSnippet) out.push(`- Reasoning effort: \`${m.reasoningEffortSnippet}\``);
  if (m.preserveReasoningSnippet) out.push(`- Preserve reasoning: \`${m.preserveReasoningSnippet}\``);
  if (m.toolCallingDocsUrl) out.push(`- Tool calling docs: ${m.toolCallingDocsUrl}`);
  for (const [label, list] of [
    ['Strengths', m.strengths],
    ['Weaknesses', m.weaknesses],
    ['Best for', m.bestFor],
  ] as const) {
    if (list.length) out.push('', `${label}:`, '', ...list.map((s) => `- ${s}`));
  }
  out.push('');
  return out;
}

function ports(): string[] {
  const out: string[] = [];
  for (const cap of nodeCapabilities) {
    out.push(`- **${cap.label}**${cap.always ? ' (required)' : ''}: ${cap.description}`);
    for (const r of cap.rules) out.push(`  - \`${portText(r)}\` ${r.label}: ${r.why}`);
  }
  return out;
}

/** Output for a component tag; `null` drops it. */
function component(tag: Tag, ctx: LlmsContext): string[] | null {
  const a = tag.attrs;
  const abs = (href = '') => (href.startsWith('/') && !href.startsWith('//') ? ctx.site + href : href);
  if (tag.closing) return tag.name === 'Aside' ? [':::'] : null;
  switch (tag.name) {
    case 'Steps':
    case 'CardGrid':
    case 'Tabs':
    case 'ClientPicker':
    case 'ContribAccessSwitch':
      return null;
    case 'TabItem':
      return [`**${a.label ?? ''}**`];
    case 'Card':
      return [`**${a.title ?? ''}**`];
    case 'LinkCard':
      return [`- [${a.title ?? a.href}](${abs(a.href)})${a.description ? `: ${a.description}` : ''}`];
    case 'Aside':
      return [`:::${a.type ?? 'note'}${a.title ? `[${a.title}]` : ''}`];
    case 'Badge':
      return [`\`${a.text ?? ''}\``];
    case 'ConfigDrawer':
      return [`**${a.label ?? ''}**${a.note ? ` (${a.note})` : ''}:`];
    case 'ContribAccessOnly':
      return [`*Only with ${(a.mode ?? '').toUpperCase()} access:*`];
    case 'ModelFeatureMatrix':
      return modelMatrix(ctx.models);
    case 'ModelBenchmarkChart':
      return benchmarks();
    case 'PortSelector':
      return ports();
    default:
      if (Object.keys(a).length === 0) return ['(An interactive element is omitted here; see the web page.)'];
      return ['Data shown by an interactive element on the web page:', '', '```jsx', tag.raw, '```'];
  }
}

export function mdxToMarkdown(body: string, ctx: LlmsContext): string {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let fence: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const f = FENCE.exec(line);
    if (fence) {
      out.push(line);
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && f[2].trim() === '') fence = null;
      continue;
    }
    if (f) {
      fence = f[1];
      out.push(line);
      continue;
    }
    const t = line.trim();
    if (/^import\s+(['"{*]|\w+\s*(,|from\b))/.test(line)) {
      while (i < lines.length && !/(\bfrom\s*|^import\s*)(['"])[^'"]*\2;?\s*$/.test(lines[i])) i++;
      continue;
    }
    if (/^export\s/.test(line)) {
      while (i < lines.length && !/;\s*$/.test(lines[i])) i++;
      continue;
    }
    const block = /^<(style|script)\b/.exec(t);
    if (block) {
      while (i < lines.length && !lines[i].includes(`</${block[1]}>`)) i++;
      continue;
    }
    const each = /^\{\s*(\w+)\.map\(/.exec(t);
    if (each) {
      const status = ['main', 'evaluating', 'deprecated'].includes(each[1]) ? each[1] : null;
      for (const m of ctx.models) if (!status || m.status === status) out.push(...modelCard(m));
      continue;
    }
    if (/^<\/?[A-Z]/.test(t)) {
      const read = readTag(lines, i);
      if (read) {
        const indent = line.slice(0, line.length - line.trimStart().length);
        i = read.end;
        const { tag } = read;
        if (tag.name === 'LinkButton' && !tag.closing) {
          let text = tag.rest;
          while (!text.includes('</LinkButton>') && i + 1 < lines.length) text += ' ' + lines[++i];
          const label = text.replace(/<\/LinkButton>[\s\S]*$/, '').trim();
          const href = tag.attrs.href ?? '';
          out.push(`${indent}[${label}](${href.startsWith('/') ? ctx.site + href : href})`);
          continue;
        }
        const rendered = component(tag, ctx);
        if (rendered) out.push(...rendered.map((r) => (r ? indent + r : r)));
        if (tag.rest.trim()) out.push(inline(tag.rest, ctx.site));
        continue;
      }
    }
    out.push(inline(line, ctx.site));
  }
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
