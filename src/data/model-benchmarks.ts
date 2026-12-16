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
 * Every number below was re-read on 2026-12-16 from a single AA snapshot (index
 * v5.0.2), taking the unrounded values embedded in the per-model pages and
 * rounding them to one decimal. On 2026-10-27, the day after the previous read,
 * AA replaced Intelligence Index v4 with v5: nine new component evaluations in
 * four equally weighted categories, on a harder scale (deepseek-v4-1-flash-1017
 * 45.1 -> 32.4, minimax-m3-1-flash 42.7 -> 29.1, gpt-oss-120b 11.6 -> 3.8, not a
 * constant factor). Refresh the whole table from one snapshot or not at all:
 * mixing index generations across rows makes the chart compare two different
 * metrics.
 *
 * v5 publishes no "estimated" index. A model AA has not run on every component
 * gets no index at all (gemma-4-12b until December 2026), so it is `null` and
 * drops out of that chart. `intelligenceIndexEstimated` stays in the type for the
 * chart's sake, but no row sets it.
 *
 * AA gives a model's newest release the bare slug and moves older releases to
 * dated ones (DeepSeek V4.1 Flash 1214 is `deepseek-v4-1-flash`, 1017 became
 * `deepseek-v4-1-flash-1017`). A bare slug can therefore start describing a newer
 * checkpoint than NRP serves: check that `aaVariant` still names the checkpoint
 * in the model's `huggingfaceId` on every refresh.
 *
 * The coding chart was Terminal-Bench v2.1 until 2026-10-26 and Terminal-Bench
 * 4.0 until 2026-12-10. Index v5.0.2 swapped 4.0 for Terminal-Bench 4.1 — the
 * same 66 tasks, scored with updated verifiers — so 4.1 is the version inside the
 * index now. Scores moved by up to a point between the two (glm-5.3 41.9% -> 40.9%),
 * so do not mix them across rows either, and v2.1 (glm-5.3 83.9%) is not
 * comparable to either.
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
  /** Terminal-Bench 4.1, % of tasks resolved. */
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
  retrieved: '2026-12-16',
} as const;

export const BENCHMARK_METRICS: BenchmarkMetric[] = [
  {
    label: 'Intelligence',
    subtitle: 'Artificial Analysis Intelligence Index · Higher is better',
    note:
      'A composite of nine evaluations in four equally weighted categories — knowledge ' +
      'work, coding, science, and general knowledge — and AA’s single headline number ' +
      'for general capability.',
    key: 'intelligenceIndex',
    unit: '',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index',
  },
  {
    label: 'Coding',
    subtitle: 'Terminal-Bench 4.1 · % of tasks resolved · Higher is better',
    note:
      'Agentic coding: the model is dropped into a terminal and has to finish a real ' +
      'task end to end, across software, machine learning, science, operations, ' +
      'security, hardware, and media. It is the agentic-coding component of the ' +
      'Intelligence Index and the closest published proxy for “how well does this ' +
      'model drive a coding agent”. ' +
      'It is hard enough that the smaller models resolve few or none of its tasks.',
    key: 'terminalBench',
    unit: '%',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/terminalbench-4-1',
  },
];

/**
 * Sorted by Intelligence Index descending (no index last), purely for readability
 * of this file — the chart sorts per metric.
 *
 * `qwen3-embedding` is deliberately absent: it is an embedding model, not a chat
 * model, and no chat benchmark applies to it.
 */
export const MODEL_BENCHMARKS: ModelBenchmark[] = [
  {
    modelId: 'deepseek-v4-flash',
    aaVariant: 'DeepSeek V4.1 Flash 1214 (Max)',
    aaSlug: 'deepseek-v4-1-flash',
    creator: 'deepseek',
    intelligenceIndex: 40.6,
    terminalBench: 53.0,
  },
  {
    modelId: 'glm-5',
    aaVariant: 'GLM-5.3 (Max)',
    aaSlug: 'glm-5-3',
    creator: 'zai',
    intelligenceIndex: 31.6,
    terminalBench: 40.9,
  },
  {
    modelId: 'minimax',
    aaVariant: 'MiniMax-M3.1-Flash',
    aaSlug: 'minimax-m3-1-flash',
    creator: 'minimax',
    intelligenceIndex: 29.1,
    terminalBench: 25.8,
  },
  {
    modelId: 'qwen3',
    aaVariant: 'Qwen3.8-Flash-Next',
    aaSlug: 'qwen3-8-flash-next',
    creator: 'alibaba',
    intelligenceIndex: 28.5,
    terminalBench: 24.2,
  },
  {
    modelId: 'qwen3-small',
    aaVariant: 'Qwen3.8 27B (Xhigh)',
    aaSlug: 'qwen3-8-27b',
    creator: 'alibaba',
    intelligenceIndex: 20.1,
    terminalBench: 5.6,
  },
  {
    modelId: 'gemma',
    aaVariant: 'Gemma 4 31B (Reasoning)',
    aaSlug: 'gemma-4-31b',
    creator: 'google',
    intelligenceIndex: 4.4,
    terminalBench: 0,
  },
  {
    modelId: 'gpt-oss',
    aaVariant: 'gpt-oss-120b (High)',
    aaSlug: 'gpt-oss-120b',
    creator: 'openai',
    intelligenceIndex: 3.8,
    terminalBench: 0,
  },
  {
    modelId: 'gemma-small',
    aaVariant: 'Gemma 4 12B (Reasoning)',
    aaSlug: 'gemma-4-12b',
    creator: 'google',
    intelligenceIndex: 3.4,
    terminalBench: 0,
  },
];
