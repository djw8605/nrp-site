// One running pod the portal flagged (UserViolation in the portal's rpc_user.go).
// Utilizations are fractions of the request: 0.4 is 40%.
export interface Violation {
  Name: string;
  Namespace: string;
  GpuUtilization: number;
  CpuUtilization: number;
  MemoryUtilization: number;
  GpuRequest: number;
  CpuRequest: number;
  MemoryRequest: number;
}

// The portal's allowedUtilization map (usage.go). ignoreCpu is in cores and
// ignoreMem in bytes: requests at or under them are not checked on that axis.
export interface Limits {
  gpuMinPercent: number;
  cpuMinPercent: number;
  cpuMaxPercent: number;
  memMinPercent: number;
  memMaxPercent: number;
  ignoreCpu: number;
  ignoreMem: number;
}

export type Verdict = 'low' | 'high' | 'ok' | 'exempt' | 'none';

// Mirrors the portal's podWorker test, axis by axis, so the page never marks an
// axis the portal did not flag.
export const verdicts = (v: Violation, t: Limits | null): Record<'gpu' | 'cpu' | 'mem', Verdict> => {
  const range = (u: number, min: number, max: number): Verdict => (u < min ? 'low' : u > max ? 'high' : 'ok');
  if (!t) return { gpu: 'none', cpu: 'none', mem: 'none' };
  return {
    gpu: v.GpuRequest > 0 ? range(v.GpuUtilization, t.gpuMinPercent, Infinity) : 'none',
    cpu: v.CpuRequest > t.ignoreCpu ? range(v.CpuUtilization, t.cpuMinPercent, t.cpuMaxPercent) : 'exempt',
    mem: v.MemoryRequest > t.ignoreMem ? range(v.MemoryUtilization, t.memMinPercent, t.memMaxPercent) : 'exempt',
  };
};

export const pct = (fraction: number) => `${Math.round((fraction || 0) * 100)}%`;

export const cores = (n: number) => `${+(n || 0).toFixed(2)} ${n === 1 ? 'core' : 'cores'}`;

export const bytes = (size: number) => {
  if (!size || size < 0) return '0 B';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1);
  return `${+(size / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
};

// Shared attributes for the small inline status icons.
export const iconAttrs = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': 2,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
  'aria-hidden': 'true',
};

const GRAFANA = 'https://grafana.nrp-nautilus.io/d';
export const grafanaPods = (ns: string) =>
  `${GRAFANA}/85a562078cdf77779eaa1add43ccec1e/kubernetes-compute-resources-namespace-pods?var-namespace=${encodeURIComponent(ns)}`;
export const grafanaGpus = (ns: string) =>
  `${GRAFANA}/dRG9q0Ymz/k8s-compute-resources-namespace-gpus?var-namespace=${encodeURIComponent(ns)}`;
