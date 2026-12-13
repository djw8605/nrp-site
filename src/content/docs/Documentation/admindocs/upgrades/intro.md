---
title: Upgrades Introduction
description: Introduction to cluster upgrades
---

**Make sure to update `src\pages\services-status.astro` and the `nautilus-config` ConfigMap in the `kube-system` namespace as well for [Services Status](/services-status/), if applicable.**

**Instructions for other cluster or service upgrades can be found in relevant individual pages. They likely require additional procedures.**

**List of services that can be upgraded just by changing the container image version (namespaces within parentheses):** Synapse (matrix-synapse), Element (matrix-synapse), Plausible Analytics (monitoring)

- **Synapse** applies its database migrations itself at startup and does not serve until they finish. Some take an exclusive table lock, which waits for a running `pg_dumpall` of the `backup-matrix` CronJob, so upgrade when no backup Job is running.
- **WebODM** (webodm) runs pinned `webodm/webodm_webapp` and `webodm/webodm_db` images. Read the release notes before a major version: the database image can upgrade PostgreSQL in place on its first start, which cannot be undone, so dump the database first.
- **Stalwart** (stalwart) is upgraded by setting `STALWART_VERSION` in [nrp/stalwart](https://gitlab.nrp-nautilus.io/nrp/stalwart) and applying it; the README there describes how.

**List of services that are automatically upgraded in restarts (namespaces within parentheses):** SuperSplat (supersplat), EtherPad (etherpad, requires manual PostgreSQL update), BentoPDF (bentopdf), Jitsi (jitsi), Draw.io (drawio), Yopass (yopass), HedgeDoc (hedgedoc), LanguageTool (nextcloud), Collabora (nextcloud)

## Priority of service workloads

Service workloads should run with `priorityClassName: owner`, so ordinary pods cannot keep them from being scheduled. A namespace may use it
only if it matches `high_priority_ban_exceptions` in the `nautilus-config` ConfigMap; otherwise the portal gives it a
`high-priority-ban` ResourceQuota that rejects the pods. The portal does not remove that quota when a namespace is added to
the list later, so delete it by hand. Pin a service to a zone or node only with preferred affinity: a required one takes
the service down with that node.

Great server to keep track of expiring versions: [https://endoflife.date](https://endoflife.date)
