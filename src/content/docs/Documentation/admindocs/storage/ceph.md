---
title: Ceph Recover
description: "Ceph cluster recovery steps run through the kubectl-rook-ceph plugin."
---

## Finding lost objects

Install [kubectl-rook-ceph](https://github.com/rook/kubectl-rook-ceph)

`kubectl rook-ceph --operator-namespace rook-system -n rook debug start rook-ceph-osd-<id>`

`ceph-objectstore-tool --data-path=/var/lib/rook/rook/... --mon-initial-members=... --dry-run --op=fix-lost`

`kubectl rook-ceph --operator-namespace rook-system -n rook debug stop rook-ceph-osd-<id>`

## Settings every Rook cluster shares

Set on 2026-11-18 in `rook`, `rook-central`, `rook-east`, `rook-haosu`, `rook-pacific`, `rook-south-east`, `rook-tide` and `rook-ucsd` (`rook-fullerton` is external), with `ceph config set` in each cluster's tools pod. Keep a new cluster on the same values.

- **A failed drive heals itself, a host that is down does not move data.** `mon_osd_down_out_subtree_limit` is `host`: an OSD that stays down for ten minutes (`mon_osd_down_out_interval`) is marked out and its data is copied elsewhere, unless every OSD of its host is down, which is what a reboot, a dead node or a site outage looks like. The exception is `rook-haosu`, which keeps the default `rack`, because ten of its hosts carry a single OSD and `host` would never heal those.
- **No cluster-wide `noout`.** With the flag set no OSD is ever marked out, so a dead drive leaves its placement groups one copy short for as long as nobody notices: `osd.46` of `rook-east` stayed that way for nine days. `rook-central` and `rook-east` had the flag until 2026-11-18. To hold one host or site in place for a planned stop, flag only that CRUSH node and remove the flag afterwards: `ceph osd set-group noout <host or datacenter>`, `ceph osd unset-group noout <the same>`.
- **The balancer evens out to one placement group.** `mgr/balancer/upmap_max_deviation` is `1` (the default is 5), with the balancer on in `upmap` mode. One placement group of the large pools is about 1 % of a drive in `rook`, so a tolerance of five left drives five points apart. The balancer does not run while any object is degraded (`ceph balancer status` says so), which is another reason to let a failed drive heal quickly.
- **Watch the fullest OSD, not the average.** When one OSD reaches `full_ratio` (0.95), Ceph flags every pool whose CRUSH rule can reach it as full, and every write to the cluster fails, CephFS, RBD and S3 alike. `rook` was 79 % full on average when that happened on 2026-11-17: `ceph osd df` sorted by `%USE` shows how far the fullest OSD is from the ratio.
- **Two settings are changed only for a while and put back:** `osd_mclock_profile` (`balanced`; `high_recovery_ops` while a large backfill has to finish) and, in an emergency, `full_ratio` (`ceph osd set-full-ratio 0.96` buys room on a full OSD until data has moved off it; back to `0.95` afterwards).

