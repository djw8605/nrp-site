/**
 * The ports a contributed node exposes to the internet, by the services it
 * runs. Rendered by `components/docs/PortSelector.astro` on
 * /documentation/admindocs/participating/network.
 *
 * Source of truth is the cluster's Calico policy, not this file:
 * https://gitlab.nrp-nautilus.io/prp/calico/-/blob/master/policy_new.yaml
 * Each rule below names the GlobalNetworkPolicy it mirrors. When the policy
 * changes, change this to match.
 *
 * Only internet-facing ports belong here. Deliberately absent, because each is
 * scoped to a host list that changes constantly and the page's answer to all of
 * them is the same — leave the node unfiltered and let Calico decide:
 *   - node-to-node traffic: the VXLAN overlay, the kubelet, Calico, storage
 *     (`allow-cluster-internal-ingress-auto`, sourced from the networkset)
 *   - perfSONAR measurement hosts (`perfsonar-i2`)
 *   - outbound, which is never filtered (`allow-outbound-external`)
 */

export interface PortRule {
  /** A single port or an inclusive range ("50000-51000"). Omit for ICMP. */
  ports?: string;
  protocol: 'tcp' | 'udp' | 'icmp';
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
        label: 'SSH',
        why: 'Administrative access for NRP operators.',
      },
      // allow-global
      {
        ports: '443',
        protocol: 'tcp',
        label: 'HTTPS',
        why: 'Opened on every node by the cluster policy.',
      },
      // allow-ping
      {
        protocol: 'icmp',
        label: 'ICMP',
        why: 'Ping, and path-MTU discovery: jumbo frames only work if "fragmentation needed" messages get through.',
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
        label: 'Data access',
        why: 'Object reads over HTTPS and XRootD. Clients and other caches across the federation fetch from here.',
      },
      // stashcache-new (nautilus.io/stashcache)
      {
        ports: '8444',
        protocol: 'tcp',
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
        label: 'HTTPS',
        why: 'The Globus Connect Server manager, which the Globus service drives transfers through.',
      },
      // globus (nautilus.io/globus)
      {
        ports: '50000-51000',
        protocol: 'tcp',
        label: 'GridFTP data',
        why: 'Data channels for transfers, opened directly to the remote endpoint.',
      },
    ],
  },
];

/** "22/tcp", "50000–51000/tcp", "icmp". */
export const portText = (rule: Pick<PortRule, 'ports' | 'protocol'>) =>
  rule.ports ? `${rule.ports.replace('-', '–')}/${rule.protocol}` : rule.protocol;
