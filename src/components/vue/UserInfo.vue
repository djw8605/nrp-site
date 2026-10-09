<template>
  <section v-if="!user" class="ui-panel grid max-w-xl gap-4 p-6 md:p-8" aria-labelledby="ui-h1">
    <h1 id="ui-h1" class="font-display text-h2 font-bold text-heading">User info</h1>
    <p class="text-body">
      Log in to see your account: what you can do on the NRP, the namespaces you belong to, and whether your running
      pods are within the usage policy.
    </p>
    <div><a class="btn-primary !px-5 !py-2 text-sm" :href="loginUrl()">Log in</a></div>
  </section>

  <div v-else-if="loading" class="ui-panel grid gap-3 p-6" aria-busy="true">
    <h1 class="font-display text-h2 font-bold text-heading">User info</h1>
    <p class="text-sm text-muted" role="status">Loading your account…</p>
    <div v-for="i in 3" :key="i" class="h-10 animate-pulse rounded-md bg-surface-2 motion-reduce:animate-none"></div>
  </div>

  <section v-else-if="loadError" class="ui-panel grid max-w-xl gap-3 p-6" aria-labelledby="ui-h1">
    <h1 id="ui-h1" class="font-display text-h2 font-bold text-heading">User info</h1>
    <p class="text-body" role="alert">Could not load your account: {{ loadError }}</p>
    <p class="text-sm text-muted">If you were logged in a while ago, your session may have expired.</p>
    <div class="flex flex-wrap gap-3">
      <button type="button" class="btn-secondary !px-4 !py-2 text-sm" @click="load">Try again</button>
      <a class="btn-tertiary !px-0 text-sm" :href="loginUrl()">Log in again</a>
    </div>
  </section>

  <div v-else-if="shown" class="grid gap-10">
    <!-- Admin bar: user lookup first, since it is why admins open this page; while
         viewing someone it also says whose account is on screen and how to get back. -->
    <section
      v-if="me?.IsAdmin"
      class="grid gap-3 rounded-lg border border-hairline bg-surface-2 px-4 py-3"
      aria-label="NRP admin tools"
    >
      <div v-if="viewed" class="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
        <p class="text-sm text-body" role="status">
          You are viewing <span class="font-semibold text-heading">{{ displayName(viewed) }}</span
          >'s account as an NRP admin.
        </p>
        <button type="button" class="btn-secondary !px-4 !py-1.5 text-sm" @click="backToMe">Back to my account</button>
      </div>
      <form
        role="search"
        aria-label="Look up a user"
        class="flex flex-wrap items-center gap-x-3 gap-y-2"
        @submit.prevent="lookupChosen"
      >
        <label for="ui-lookup" class="text-sm font-semibold text-heading">
          {{ viewed ? 'Look up another user' : 'Look up a user' }}
        </label>
        <div class="min-w-[14rem] flex-1">
          <AutoComplete
            v-model="chosen"
            input-id="ui-lookup"
            option-label="Title"
            force-selection
            fluid
            :suggestions="suggestions"
            :min-length="3"
            placeholder="Name or email, at least 3 characters"
            :aria-describedby="lookupError ? 'ui-lookup-error' : undefined"
            @complete="suggest"
            @option-select="lookupChosen"
          />
        </div>
        <button type="submit" class="btn-secondary !px-4 !py-2 text-sm" :disabled="lookingUp">
          {{ lookingUp ? 'Looking up…' : 'Look up' }}
        </button>
      </form>
      <p v-if="lookupError" id="ui-lookup-error" class="text-sm text-body" role="alert">{{ lookupError }}</p>
    </section>

    <!-- Identity -->
    <header class="flex items-start gap-4">
      <span class="ui-avatar" aria-hidden="true">{{ initials(shown) }}</span>
      <div class="grid min-w-0 gap-1.5">
        <h1 class="font-display text-h2 font-bold text-heading">{{ displayName(shown) }}</h1>
        <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span class="ui-break font-mono text-heading">{{ shown.Email }}</span>
          <span v-if="shown.Username && shown.Username !== shown.Email">
            username <span class="ui-break font-mono text-heading">{{ shown.Username }}</span>
          </span>
          <span v-if="shown.IDP">signed in through {{ shown.IDP }}</span>
        </p>
        <p v-if="shown.IsAdmin || (!viewed && shown.IsNrpAdmin)" class="flex flex-wrap gap-2 pt-1">
          <span v-if="shown.IsAdmin" class="ui-chip">NRP admin</span>
          <span v-if="!viewed && shown.IsNrpAdmin" class="ui-chip">NRP staff</span>
        </p>
      </div>
    </header>

    <!-- Where you stand -->
    <section class="grid gap-4" aria-labelledby="ui-standing">
      <h2 id="ui-standing" class="sr-only">Account status</h2>
      <dl class="ui-panel divide-y divide-hairline">
        <div class="ui-row">
          <dt class="ui-dt">Access</dt>
          <dd class="grid gap-1">
            <span class="font-semibold text-heading">{{ accessLabel }}</span>
            <span class="text-sm text-body">{{ accessDetail }}</span>
            <span v-if="shown.PromotedBy" class="text-sm text-muted">
              Made an NRP admin by <span class="ui-break font-mono">{{ shown.PromotedBy }}</span>
            </span>
          </dd>
        </div>
        <div v-if="hasWork" class="ui-row">
          <dt class="ui-dt">Namespaces</dt>
          <dd class="text-body">
            <a v-if="nsRows.length" href="#ui-namespaces" class="link-quiet">{{
              plural(nsRows.length, 'namespace')
            }}</a>
            <span v-else>None</span>
          </dd>
        </div>
        <div v-if="hasWork" class="ui-row">
          <dt class="ui-dt">Usage policy</dt>
          <dd class="flex items-center gap-2">
            <svg v-if="violations.length === 0" class="ui-ok shrink-0" v-bind="iconAttrs">
              <path d="M20 6 9 17l-5-5"></path>
            </svg>
            <svg v-else class="ui-bad shrink-0" v-bind="iconAttrs">
              <path d="M12 9v4M12 17h.01"></path>
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"></path>
            </svg>
            <a v-if="violations.length" href="#ui-usage" class="link-quiet">
              {{ plural(violations.length, 'running pod') }} outside the policy
            </a>
            <span v-else class="text-body">Every running pod is within the policy</span>
          </dd>
        </div>
      </dl>

      <!-- One next step, for your own account only -->
      <div v-if="!viewed && nsRows.length === 0" class="grid max-w-2xl gap-3">
        <p class="text-body">
          You are not in a namespace yet, so you cannot run anything on Nautilus. Ask a namespace admin, usually your PI
          or course instructor, to add you. Give them the email you sign in with:
          <span class="ui-break font-mono text-sm text-heading">{{ shown.Email }}</span>
        </p>
        <p class="text-body">
          Starting a new research group or course? Ask in the support chat and an NRP admin will set up a namespace with
          you.
        </p>
        <div class="flex flex-wrap gap-3">
          <a class="btn-primary !px-5 !py-2 text-sm" href="/contact">Ask in the support chat</a>
          <a class="btn-secondary !px-5 !py-2 text-sm" href="/get-access">How access works</a>
        </div>
      </div>
      <div v-else-if="!viewed && shown.IsAdmin" class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a class="btn-primary !px-5 !py-2 text-sm" href="/namespaces">Manage namespaces</a>
        <p class="max-w-xl text-sm text-muted">
          The NRP holds you responsible for all activity in the namespaces you manage.
        </p>
      </div>
      <p v-else-if="!viewed" class="max-w-2xl text-sm text-muted">
        To start a namespace of your own, ask in the <a class="link" href="/contact">support chat</a> to become an NRP
        admin.
      </p>
    </section>

    <!-- Namespaces -->
    <section v-if="nsRows.length" id="ui-namespaces" class="grid gap-4" aria-labelledby="ui-ns-h">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ui-ns-h" class="font-display text-h3 font-semibold text-heading">Namespaces</h2>
        <a v-if="!viewed" href="/namespaces" class="link-quiet text-sm">Open the namespace manager</a>
      </div>
      <ul class="ui-panel divide-y divide-hairline">
        <li
          v-for="row in nsRows"
          :key="row.name"
          class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3"
        >
          <span class="grid min-w-0 gap-0.5">
            <a
              v-if="row.path"
              :href="`/namespaces?ns=${encodeURIComponent(row.path)}`"
              class="link-quiet ui-break font-mono text-sm"
              >{{ row.name }}</a
            >
            <span v-else class="ui-break font-mono text-sm text-heading">{{ row.name }}</span>
            <span v-if="row.parent" class="ui-break text-xs text-muted">in {{ row.parent }}</span>
          </span>
          <span v-if="row.features.length" class="flex gap-1.5">
            <span v-for="f in row.features" :key="f" class="ui-chip">{{ f }}</span>
          </span>
        </li>
      </ul>
      <p v-if="!viewed && llmNamespaces > 0" class="text-sm text-muted">
        {{ llmNamespaces === 1 ? 'One of your namespaces has' : `${llmNamespaces} of your namespaces have` }} LLM
        access.
        <a class="link" href="/llmtoken">Create an LLM API key</a>
      </p>
    </section>

    <!-- Resource use -->
    <section v-if="hasWork" id="ui-usage" class="grid gap-4" aria-labelledby="ui-usage-h">
      <h2 id="ui-usage-h" class="font-display text-h3 font-semibold text-heading">Resource use</h2>
      <p class="max-w-2xl text-body">
        Pods should use what they request. A running pod is outside the policy when its use falls outside these ranges
        of its request:
        <template v-if="limits">
          GPU above <strong class="whitespace-nowrap text-heading">{{ pct(limits.gpuMinPercent) }}</strong
          >, CPU
          <strong class="whitespace-nowrap text-heading"
            >{{ pct(limits.cpuMinPercent) }}–{{ pct(limits.cpuMaxPercent) }}</strong
          >, memory
          <strong class="whitespace-nowrap text-heading"
            >{{ pct(limits.memMinPercent) }}–{{ pct(limits.memMaxPercent) }}</strong
          >.
        </template>
      </p>

      <p v-if="violations.length === 0" class="flex items-center gap-2 text-body">
        <svg class="ui-ok shrink-0" v-bind="iconAttrs"><path d="M20 6 9 17l-5-5"></path></svg>
        {{ viewed ? 'None of their' : 'None of your' }} running pods are outside the policy right now.
      </p>
      <PodList v-else :pods="violations" :limits="limits" />

      <details class="ui-details max-w-2xl">
        <summary class="cursor-pointer text-sm font-semibold text-heading">How pods are checked</summary>
        <ul class="mt-3 grid list-disc gap-1.5 pl-5 text-sm text-body">
          <li>The portal checks running pods every 10 minutes. Pods younger than 30 minutes are not checked yet.</li>
          <li v-if="limits">
            CPU is only checked on pods requesting more than {{ cores(limits.ignoreCpu) }}, and memory only on pods
            requesting more than {{ bytes(limits.ignoreMem) }}.
          </li>
          <li>Opportunistic (negative-priority) pods and JupyterHub pods are not checked.</li>
          <li>
            The policy allows a user no more than 4 pods outside these ranges. Namespaces that keep requesting more than
            they use risk being banned.
          </li>
          <li>
            Use the <a class="link" href="/documentation/userdocs/running/monitoring/">monitoring dashboards</a> to set
            requests that match real use, and read the full
            <a class="link" href="/documentation/userdocs/start/policies/">usage policies</a>.
          </li>
        </ul>
      </details>
    </section>

    <!-- Admin: other people's pods in your namespaces -->
    <section v-if="!viewed && others.length" class="grid gap-4" aria-labelledby="ui-others-h">
      <div class="grid gap-1">
        <h2 id="ui-others-h" class="font-display text-h3 font-semibold text-heading">Other people's pods</h2>
        <p class="max-w-2xl text-sm text-muted">
          Pods outside the policy, run by other people in the namespaces you manage.
        </p>
      </div>
      <div class="ui-panel divide-y divide-hairline overflow-hidden">
        <details v-for="o in others" :key="o.email" class="ui-person">
          <summary class="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span class="ui-break font-mono text-sm text-heading">{{ o.email }}</span>
            <span class="text-sm text-muted">{{ plural(o.pods.length, 'pod') }}</span>
          </summary>
          <div class="border-t border-hairline bg-surface-1 px-4">
            <PodList :pods="o.pods" :limits="limits" bare />
          </div>
        </details>
      </div>
    </section>

    <!-- Ground rules -->
    <aside v-if="!viewed" class="grid max-w-2xl gap-2 border-t border-hairline pt-6 text-sm text-muted">
      <p>
        NRP storage is not approved for protected data. Do not store HIPAA, FISMA, FERPA, or any other regulated data on
        NRP machines.
      </p>
      <p>
        Your use of the NRP is covered by the
        <a class="link" href="/NRP-AUP.pdf">Acceptable Use Policy</a>.
      </p>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useStore } from '@nanostores/vue';
import AutoComplete from 'primevue/autocomplete';
import { userStore } from '../../auth.ts';
import PodList from './userinfo/PodList.vue';
import { bytes, cores, iconAttrs, pct, type Limits, type Violation } from './userinfo/format';
import { leaf, loginUrl, parentPath, nodeFeatures, rpc, type GroupNode } from './namespaces/model';

// What user.GetUserInfo returns. IsAdmin is membership in the NRP-wide admins
// group ("NRP admin" everywhere on the site); IsNrpAdmin is NRP staff, and the
// backend always computes it for the caller, never for a looked-up user.
interface Info {
  Username?: string;
  Name?: string;
  Email?: string;
  IDP?: string;
  IsAdmin?: boolean;
  IsNrpAdmin?: boolean;
  PromotedBy?: string;
  Namespaces?: string[] | null;
  Violations?: Violation[] | null;
  OtherViolations?: Record<string, Violation[]> | null;
  AllowedUtilization?: Limits | null;
}

interface UserHit {
  ID: string;
  Title: string;
}

const user = useStore(userStore);

const me = ref<Info | null>(null);
const viewed = ref<Info | null>(null);
const groups = ref<GroupNode[]>([]);
const loading = ref(true);
const loadError = ref('');

const chosen = ref<UserHit | string | null>(null);
const suggestions = ref<UserHit[]>([]);
const lookingUp = ref(false);
const lookupError = ref('');

const shown = computed(() => viewed.value ?? me.value);
const limits = computed(() => shown.value?.AllowedUtilization ?? null);
const violations = computed(() => shown.value?.Violations ?? []);

const others = computed(() =>
  Object.entries(me.value?.OtherViolations ?? {})
    .filter(([, pods]) => pods?.length)
    .map(([email, pods]) => ({ email, pods }))
    .sort((a, b) => b.pods.length - a.pods.length || a.email.localeCompare(b.email))
);

// GetUserInfo lists direct memberships by leaf name. ListUserGroups (your own
// account only) supplies each one's full path and features, so a row can link
// into /namespaces and say what the namespace is for.
const nsRows = computed(() => {
  const names = shown.value?.Namespaces ?? [];
  const byLeaf = new Map<string, GroupNode>();
  for (const g of groups.value) {
    const key = leaf(g.Name);
    if (!byLeaf.has(key) || g.IsMember) byLeaf.set(key, g);
  }
  return names.map((name) => {
    const g = byLeaf.get(name);
    return {
      name,
      path: g?.Name ?? null,
      parent: g ? parentPath(g.Name) : '',
      features: nodeFeatures(g),
    };
  });
});
// Someone in no namespace has nothing running, so pod usage says nothing about them.
const hasWork = computed(() => nsRows.value.length > 0 || violations.value.length > 0);
const llmNamespaces = computed(() => nsRows.value.filter((r) => r.features.includes('LLM')).length);

const accessLabel = computed(() => {
  const s = shown.value;
  if (!s) return '';
  if (s.IsAdmin) return 'NRP admin';
  if (nsRows.value.length) return 'User';
  return 'Not in a namespace yet';
});
const accessDetail = computed(() => {
  const you = !viewed.value;
  const s = shown.value;
  if (!s) return '';
  if (s.IsAdmin)
    return you ? 'You can create namespaces and add people to them.' : 'Can create namespaces and add people to them.';
  if (nsRows.value.length)
    return you ? 'You can run work in the namespaces you belong to.' : 'Can run work in the namespaces they belong to.';
  return you
    ? 'A namespace admin needs to add you before you can run work.'
    : 'Cannot run work until an admin adds them to a namespace.';
});

const displayName = (i: Info) => i.Name || i.Username || i.Email || 'Unknown user';
const initials = (i: Info) => {
  const parts = displayName(i)
    .replace(/@.*/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const getInfo = (UserID: string) => rpc.request({ method: 'user.GetUserInfo', params: { UserID } }) as Promise<Info>;

// Lookups are kept in the URL so an admin can share or reload one.
const writeUrl = (id: string | null) => {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('user', id);
  else url.searchParams.delete('user');
  window.history.replaceState({}, '', url);
};

let loadSeq = 0;
const load = async () => {
  if (!user.value) return;
  const seq = ++loadSeq;
  loading.value = true;
  loadError.value = '';
  try {
    const [info, g] = await Promise.all([
      getInfo(''),
      // Guests are refused here; the page still works from GetUserInfo alone.
      rpc.request({ method: 'groups.ListUserGroups' }).catch(() => null),
    ]);
    if (seq !== loadSeq) return;
    me.value = info;
    groups.value = (g as { Namespaces?: GroupNode[] } | null)?.Namespaces ?? [];
    const wanted = new URLSearchParams(window.location.search).get('user');
    if (wanted && info.IsAdmin) await lookup(wanted);
  } catch (err: unknown) {
    if (seq === loadSeq) loadError.value = err instanceof Error ? err.message : String(err);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
};

const lookup = async (id: string) => {
  lookingUp.value = true;
  lookupError.value = '';
  try {
    viewed.value = await getInfo(id);
    // The admin bar now names who is on screen, so empty the field for the next lookup.
    chosen.value = null;
    writeUrl(id);
    window.scrollTo({ top: 0 });
  } catch (err: unknown) {
    lookupError.value = `Could not look up ${id}. ${err instanceof Error ? err.message : ''}`;
  } finally {
    lookingUp.value = false;
  }
};

const lookupChosen = () => {
  const hit = chosen.value;
  if (hit && typeof hit === 'object' && hit.ID) lookup(hit.ID);
  else lookupError.value = 'Pick a person from the suggestions first.';
};

let suggestSeq = 0;
const suggest = async (e: { query: string }) => {
  const term = e.query.trim();
  if (term.length < 3) return;
  const seq = ++suggestSeq;
  try {
    const res = (await rpc.request({ method: 'admin.ListUsersAC', params: { Term: term } })) as { Users?: UserHit[] };
    if (seq === suggestSeq) suggestions.value = res?.Users ?? [];
  } catch {
    if (seq === suggestSeq) suggestions.value = [];
  }
};

const backToMe = () => {
  viewed.value = null;
  chosen.value = null;
  lookupError.value = '';
  writeUrl(null);
  window.scrollTo({ top: 0 });
};

watch(
  user,
  (u) => {
    if (u) load();
  },
  { immediate: true }
);
</script>

<style scoped>
/* Colors come only from --nrp-* tokens (DESIGN.md §2). */
.ui-panel {
  border: 1px solid var(--nrp-border-hairline);
  border-radius: 0.5rem;
  background: var(--nrp-surface-page);
}
.ui-row {
  display: grid;
  gap: 0.25rem 1.5rem;
  padding: 0.875rem 1rem;
}
@media (min-width: 640px) {
  .ui-row {
    grid-template-columns: 9rem minmax(0, 1fr);
    align-items: baseline;
  }
}
.ui-dt {
  font-size: 0.875rem;
  color: var(--nrp-text-muted);
}
.ui-avatar {
  display: inline-grid;
  flex-shrink: 0;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 9999px;
  background: var(--nrp-surface-3);
  color: var(--nrp-text-heading);
  font-family: var(--nrp-font-display);
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.ui-chip {
  display: inline-flex;
  align-items: center;
  border: 1px solid currentColor;
  border-radius: 9999px;
  padding: 0 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.25rem;
  color: var(--nrp-link);
}
.ui-break {
  overflow-wrap: anywhere;
}
.ui-ok {
  color: var(--nrp-link);
}
.ui-bad {
  color: var(--nrp-danger);
}
.ui-details summary,
.ui-person summary {
  border-radius: 0.375rem;
}
.ui-details summary:focus-visible,
.ui-person summary:focus-visible {
  outline: 2px solid var(--nrp-ring);
  outline-offset: 2px;
}
.ui-person summary:hover {
  background: var(--nrp-surface-2);
}
.ui-person[open] summary {
  font-weight: 600;
}
</style>
