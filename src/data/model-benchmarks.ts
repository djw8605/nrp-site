/**
 * Third-party benchmark scores for the NRP-managed models, used by
 * `components/ai/ModelBenchmarkChart.astro` on the Available Models page.
 *
 * Every number here is Artificial Analysis' own published figure, read off their
 * per-model pages. Nothing is computed or estimated locally — if AA does not
 * publish a score for a model, the field is `null` and the model is dropped from
 * that chart rather than being drawn at zero. A `0` is a real score: AA ran the
 * benchmark and the model resolved none of its tasks.
 *
 * AA benchmarks a *specific* configuration of each model, and the reasoning
 * setting moves these numbers a long way. `aaVariant` records which one, and the
 * variants below were chosen to match how NRP serves the model (reasoning on,
 * highest effort, since that is the default in every case). Re-check it when
 * updating: a score copied from the non-reasoning row is not comparable.
 *
 * `modelId` keys into the `models` content collection (`src/content/models/*.yaml`).
 * A key that no longer resolves is a build-time error in the chart component, so
 * renaming a model here cannot silently drop it from the graph.
 *
 * To refresh: open each `sourceUrl` and copy the two headline numbers. There is no
 * public JSON feed, and AA's terms do not permit redistributing their dataset —
 * this is a small quotation of published figures with attribution, kept in sync by
 * hand.
 *
 * Every number below was re-read on 2026-10-26 from a single AA snapshot (index
 * v4.3.2), taking the unrounded values embedded in the per-model pages and
 * rounding them to one decimal. The index values are unchanged from the
 * 2026-10-24 read. On 2026-09-11 AA had rebaselined the index (glm-5.3 59.5 ->
 * 44.9, gpt-oss-120b 24.1 -> 12.3, not a constant factor). Refresh the whole table
 * from one snapshot or not at all: mixing index generations across rows makes the
 * chart compare two different metrics.
 *
 * The coding chart was Terminal-Bench v2.1 until 2026-10-26. AA now tags v2.1
 * "Legacy" and no longer runs it on new releases (deepseek-v4-1-flash-1017 and
 * minimax-m3-1-flash never got a score); Terminal-Bench 4.0 is the version inside
 * index v4.3.2. The two are not comparable — 4.0 is far harder (glm-5.3 83.9% on
 * v2.1, 41.9% on 4.0) — so do not mix them across rows either.
 */

import type { CreatorKey } from './model-creators';

export interface BenchmarkMetric {
  /** Axis / card title. */
  label: string;
  /** AA's own description line, reproduced under the title. */
  subtitle: string;
  /** Short note on what the benchmark actually measures. */
  note: string;
  /** Key on `ModelBenchmark` holding the value. */
  key: 'intelligenceIndex' | 'terminalBench';
  /** Unit suffix rendered after the value label, if any. */
  unit: string;
  sourceUrl: string;
}

export interface ModelBenchmark {
  /** `id` of the entry in the `models` collection. */
  modelId: string;
  /** AA's name for the exact configuration measured. */
  aaVariant: string;
  aaSlug: string;
  /** Key into `CREATORS` — decides the bar's colour and mark. */
  creator: CreatorKey;
  /** Artificial Analysis Intelligence Index, 0-100. */
  intelligenceIndex: number | null;
  /** Terminal-Bench 4.0, % of tasks resolved. */
  terminalBench: number | null;
  /**
   * AA flags the Intelligence Index as estimated when it could not run every
   * component evaluation itself. Drawn hatched, and footnoted.
   */
  intelligenceIndexEstimated?: boolean;
}

export const BENCHMARK_SOURCE = {
  name: 'Artificial Analysis',
  url: 'https://artificialanalysis.ai/leaderboards/models',
  /** Per-model pages live at `${modelUrlBase}/${aaSlug}`. */
  modelUrlBase: 'https://artificialanalysis.ai/models',
  /** Date the figures below were last read off AA. */
  retrieved: '2026-10-26',
} as const;

export const BENCHMARK_METRICS: BenchmarkMetric[] = [
  {
    label: 'Intelligence',
    subtitle: 'Artificial Analysis Intelligence Index · Higher is better',
    note:
      'A composite of ten evaluations spanning reasoning, knowledge, instruction ' +
      'following, long context, and agentic tool use — AA’s single headline number ' +
      'for general capability.',
    key: 'intelligenceIndex',
    unit: '',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index',
  },
  {
    label: 'Coding',
    subtitle: 'Terminal-Bench 4.0 · % of tasks resolved · Higher is better',
    note:
      'Agentic coding: the model is dropped into a terminal and has to finish a real ' +
      'task end to end, across software, machine learning, science, operations, and ' +
      'security. It is the agentic-coding component of the Intelligence Index and the ' +
      'closest published proxy for “how well does this model drive a coding agent”. ' +
      'It is hard enough that the smaller models resolve few or none of its tasks.',
    key: 'terminalBench',
    unit: '%',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/terminalbench-4-0',
  },
];

/**
 * Sorted by Intelligence Index descending, purely for readability of this file —
 * the chart sorts per metric.
 *
 * `qwen3-embedding` is deliberately absent: it is an embedding model, not a chat
 * model, and no chat benchmark applies to it.
 */
export const MODEL_BENCHMARKS: ModelBenchmark[] = [
  {
    modelId: 'deepseek-v4-flash',
    aaVariant: 'DeepSeek V4.1 Flash 1017 (max)',
    aaSlug: 'deepseek-v4-1-flash-1017',
    creator: 'deepseek',
    intelligenceIndex: 45.1,
    terminalBench: 33.8,
  },
  {
    modelId: 'glm-5',
    aaVariant: 'GLM-5.3 (max)',
    aaSlug: 'glm-5-3',
    creator: 'zai',
    intelligenceIndex: 44.8,
    terminalBench: 41.9,
  },
  {
    modelId: 'minimax',
    aaVariant: 'MiniMax-M3.1-Flash',
    aaSlug: 'minimax-m3-1-flash',
    creator: 'minimax',
    intelligenceIndex: 42.7,
    terminalBench: 25.8,
  },
  {
    modelId: 'qwen3',
    aaVariant: 'Qwen3.8-Flash-Next',
    aaSlug: 'qwen3-8-flash-next',
    creator: 'alibaba',
    intelligenceIndex: 39.8,
    terminalBench: 25.3,
  },
  {
    modelId: 'qwen3-small',
    aaVariant: 'Qwen3.8 27B (xhigh)',
    aaSlug: 'qwen3-8-27b',
    creator: 'alibaba',
    intelligenceIndex: 33.7,
    terminalBench: 5.6,
  },
  {
    modelId: 'kimi',
    aaVariant: 'Kimi K2.7 Code',
    aaSlug: 'kimi-k2-7-code',
    creator: 'moonshot',
    intelligenceIndex: 25.8,
    terminalBench: 1.0,
  },
  {
    modelId: 'gemma',
    aaVariant: 'Gemma 4 31B',
    aaSlug: 'gemma-4-31b',
    creator: 'google',
    intelligenceIndex: 14.7,
    terminalBench: 0,
  },
  {
    // AA has not run Terminal-Bench 4.0 on this model, so it is absent from that
    // chart (and its index is estimated, below).
    modelId: 'gemma-small',
    aaVariant: 'Gemma 4 12B',
    aaSlug: 'gemma-4-12b',
    creator: 'google',
    intelligenceIndex: 14.2,
    intelligenceIndexEstimated: true,
    terminalBench: null,
  },
  {
    modelId: 'gpt-oss',
    aaVariant: 'gpt-oss-120b (high)',
    aaSlug: 'gpt-oss-120b',
    creator: 'openai',
    intelligenceIndex: 11.6,
    terminalBench: 0,
  },
];
