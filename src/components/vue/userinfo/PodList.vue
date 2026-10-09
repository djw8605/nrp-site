<template>
  <ul class="divide-y divide-hairline" :class="bare ? '' : 'pod-list'">
    <li v-for="pod in pods" :key="pod.Namespace + '/' + pod.Name" class="grid gap-3 py-4" :class="bare ? '' : 'px-4'">
      <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p class="grid min-w-0 gap-0.5">
          <span class="pod-break font-mono text-sm font-semibold text-heading">{{ pod.Name }}</span>
          <span class="text-xs text-muted">
            in <span class="pod-break font-mono">{{ pod.Namespace }}</span>
          </span>
        </p>
        <p class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a
            v-if="pod.GpuRequest > 0"
            class="link-quiet gap-1"
            :href="grafanaGpus(pod.Namespace)"
            target="_blank"
            rel="noopener"
          >
            GPU graphs<svg v-bind="external"><path d="M7 17 17 7M9 7h8v8"></path></svg>
            <span class="sr-only">(opens Grafana in a new tab)</span>
          </a>
          <a class="link-quiet gap-1" :href="grafanaPods(pod.Namespace)" target="_blank" rel="noopener">
            CPU and memory graphs<svg v-bind="external"><path d="M7 17 17 7M9 7h8v8"></path></svg>
            <span class="sr-only">(opens Grafana in a new tab)</span>
          </a>
        </p>
      </div>

      <dl class="grid grid-cols-3 gap-3">
        <div v-for="axis in axes(pod)" :key="axis.label" class="grid content-start gap-0.5">
          <dt class="text-xs text-muted">{{ axis.label }}</dt>
          <dd class="font-display text-h4 font-semibold tabular-nums" :class="axis.bad ? 'pod-bad' : 'text-heading'">
            {{ axis.value }}
          </dd>
          <dd class="text-xs text-muted">{{ axis.of }}</dd>
          <dd class="flex items-center gap-1 text-xs" :class="axis.bad ? 'pod-bad font-semibold' : 'text-muted'">
            <svg v-if="axis.bad" v-bind="iconAttrs" width="13" height="13">
              <path d="M12 9v4M12 17h.01"></path>
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"></path>
            </svg>
            {{ axis.verdict }}
          </dd>
        </div>
      </dl>
    </li>
  </ul>
</template>

<script setup lang="ts">
import {
  bytes,
  cores,
  grafanaGpus,
  grafanaPods,
  iconAttrs,
  pct,
  verdicts,
  type Limits,
  type Verdict,
  type Violation,
} from './format';

// bare drops the panel border, for a list that already sits inside one.
const props = defineProps<{ pods: Violation[]; limits: Limits | null; bare?: boolean }>();

const external = { ...iconAttrs, width: 12, height: 12 };

const words = (v: Verdict, min: number, max?: number) =>
  ({
    low: `Below ${pct(min)}`,
    high: `Above ${pct(max ?? 0)}`,
    ok: 'Within range',
    exempt: 'Small request, not checked',
    none: '',
  })[v];

// Each axis says its use, what was requested, and, in words, whether it is out
// of range. Color repeats the words; it never carries them alone.
const axes = (pod: Violation) => {
  const v = verdicts(pod, props.limits);
  const t = props.limits;
  return [
    pod.GpuRequest > 0
      ? {
          label: 'GPU',
          value: pct(pod.GpuUtilization),
          of: `of ${pod.GpuRequest} ${pod.GpuRequest === 1 ? 'GPU' : 'GPUs'}`,
          verdict: t ? words(v.gpu, t.gpuMinPercent) : '',
          bad: v.gpu === 'low',
        }
      : { label: 'GPU', value: 'None', of: 'not requested', verdict: '', bad: false },
    {
      label: 'CPU',
      value: pct(pod.CpuUtilization),
      of: `of ${cores(pod.CpuRequest)}`,
      verdict: t ? words(v.cpu, t.cpuMinPercent, t.cpuMaxPercent) : '',
      bad: v.cpu === 'low' || v.cpu === 'high',
    },
    {
      label: 'Memory',
      value: pct(pod.MemoryUtilization),
      of: `of ${bytes(pod.MemoryRequest)}`,
      verdict: t ? words(v.mem, t.memMinPercent, t.memMaxPercent) : '',
      bad: v.mem === 'low' || v.mem === 'high',
    },
  ];
};
</script>

<style scoped>
.pod-list {
  border: 1px solid var(--nrp-border-hairline);
  border-radius: 0.5rem;
  background: var(--nrp-surface-page);
}
.pod-bad {
  color: var(--nrp-danger);
}
.pod-break {
  overflow-wrap: anywhere;
}
</style>
