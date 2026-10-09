/**
 * What a contributed node needs reachable, by the services it runs. Rendered by
 * `components/docs/PortSelector.astro` on /documentation/admindocs/participating/network.
 *
 * Source of truth is the cluster's Calico policy, not this file:
 * https://gitlab.nrp-nautilus.io/prp/calico/-/blob/master/policy_new.yaml
 * Each rule below names the GlobalNetworkPolicy it mirrors. When the policy
 * changes, change this to match — the page tells campus network teams what to
 * open, so a stale entry here breaks a node on join day.
 *
 * Deliberately absent: anything only exchanged between cluster nodes (kubelet,
 * VXLAN, Calico's Typha and BGP, Ceph). `allow-cluster-internal-ingress-auto`
 * admits all of it from the networkset, so it is summarised as one rule rather
 * than listed port by port.
 */

/**
 * Who has to be able to reach the port. Ordered as the page groups them —
 * widest exposure first, because that is what a campus firewall review asks about.
 */
export type PortScope = 'world' | 'listed' | 'cluster' | 'outbound';

export const scopeLabels: Record<PortScope, string> = {
  world: 'From anywhere',
  listed: 'From specific hosts',
  cluster: 'From other Nautilus nodes',
  outbound: 'Outbound',
};

export interface PortRule {
  /** A single port or an inclusive range ("50000-51000"). Omit for "every port". */
  ports?: string;
  protocol: 'tcp' | 'udp' | 'icmp' | 'any';
  scope: PortScope;
  label: string;
  why: string;
}

export interface NodeCapability {
  id: string;
  label: string;
  description: string;
  /** Required on every node; rendered as a fixed check, not a checkbox. */
  always?: boolean;
  rules: PortRule[];
}

export const nodeCapabilities: NodeCapability[] = [
  {
    id: 'base',
    label: 'Every node',
    description: 'The minimum to join Nautilus and be administered.',
    always: true,
    rules: [
      // allow-global
      {
        ports: '22',
        protocol: 'tcp',
        scope: 'world',
        label: 'SSH',
        why: 'Administrative access for NRP operators.',
      },
      // allow-global
      {
        ports: '443',
        protocol: 'tcp',
        scope: 'world',
        label: 'HTTPS',
        why: 'Opened on every node by the cluster policy.',
      },
      // allow-ping
      {
        protocol: 'icmp',
        scope: 'world',
        label: 'ICMP',
        why: 'Ping, and path-MTU discovery: jumbo frames only work if "fragmentation needed" messages get through.',
      },
      // perfsonar-i2
      {
        protocol: 'tcp',
        scope: 'listed',
        label: 'perfSONAR measurement hosts',
        why: 'Throughput tests from the Internet2 and regional perfSONAR hosts named in the cluster policy.',
      },
      // allow-cluster-internal-ingress-auto
      {
        protocol: 'any',
        scope: 'cluster',
        label: 'Cluster traffic',
        why: 'The pod overlay (VXLAN, 4789/udp), the kubelet (10250/tcp), Calico, and storage. Sources are the hosts in the Calico networkset.',
      },
      // allow-outbound-external
      {
        protocol: 'any',
        scope: 'outbound',
        label: 'Registries and updates',
        why: 'Container image pulls from Docker Hub and other registries, plus OS updates. Outbound traffic is not restricted.',
      },
    ],
  },
  {
    id: 'osdf',
    label: 'OSDF cache or origin',
    description: 'A Pelican cache or origin serving the Open Science Data Federation.',
    rules: [
      // stashcache-new (nautilus.io/stashcache)
      {
        ports: '8443',
        protocol: 'tcp',
        scope: 'world',
        label: 'Data access',
        why: 'Object reads over HTTPS and XRootD. Clients and other caches across the federation fetch from here.',
      },
      // stashcache-new (nautilus.io/stashcache)
      {
        ports: '8444',
        protocol: 'tcp',
        scope: 'world',
        label: 'Pelican web',
        why: 'Token issuance, director health checks, and metrics.',
      },
    ],
  },
  {
    id: 'globus',
    label: 'Globus endpoint',
    description: 'A Globus Connect Server data transfer node.',
    rules: [
      // globus (nautilus.io/globus)
      {
        ports: '443',
        protocol: 'tcp',
        scope: 'world',
        label: 'HTTPS',
        why: 'The Globus Connect Server manager, which the Globus service drives transfers through.',
      },
      // globus (nautilus.io/globus)
      {
        ports: '50000-51000',
        protocol: 'tcp',
        scope: 'world',
        label: 'GridFTP data',
        why: 'Data channels for transfers, opened directly to the remote endpoint.',
      },
    ],
  },
];

/** "22/tcp", "50000–51000/tcp", "icmp", "all tcp", "all". */
export const portText = (rule: Pick<PortRule, 'ports' | 'protocol'>) => {
  if (rule.ports) return `${rule.ports.replace('-', '–')}/${rule.protocol}`;
  if (rule.protocol === 'any') return 'all';
  if (rule.protocol === 'icmp') return 'icmp';
  return `all ${rule.protocol}`;
};
