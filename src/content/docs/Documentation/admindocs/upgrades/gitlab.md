---
title: GitLab
description: 'Run and upgrade the platform GitLab instance: its settings, upgrades, registry, backups and GitLab agents.'
---

## How GitLab runs

GitLab runs the official Enterprise Edition image [`gitlab/gitlab-ee`](https://hub.docker.com/r/gitlab/gitlab-ee) as
the `gitlab` Deployment in the `gitlab` namespace. Its license is under **Admin > Subscription**. Keep the `gitlab-ee`
image on every upgrade: a `gitlab-ce` tag turns the instance into Community Edition and drops the licensed features.

- **Settings:** ConfigMap `gitlab-config`, key `base.rb`, loaded through `GITLAB_OMNIBUS_CONFIG`. Secrets reach it as
  environment variables from Kubernetes Secrets, read in `base.rb` with `ENV[...]`; never write a secret into the
  ConfigMap.
- **Data:** PVC `gitlab`, mounted at `/home/git/data` (`repositories`, `shared`, `uploads`, `builds`, `backups`). The
  files belong to uid/gid 1000, so the container command deletes the image's `ubuntu` user (uid 1000) before init and
  `base.rb` sets `user['uid']` and `user['gid']` to 1000.
- **State:** PVC `gitlab-state` holds `/etc/gitlab` (including `gitlab-secrets.json`) and `/var/opt/gitlab` (Redis,
  Gitaly runtime). `gitlab-secrets.json` holds the keys for data GitLab encrypts; a copy is in Secret
  `gitlab-secrets-json`, to refresh whenever the file changes.
- **SSH host keys:** Secret `gitlab-ssh-host-keys`, copied into `/etc/gitlab` by the `host-keys` init container.
  Clients connect to `gitlab-ssh.nrp-nautilus.io:30622` (Service `gitlab-ssh`).
- **Database:** the Postgres cluster `gitlab-db` (Zalando operator). **Registry:** the separate `gitlab-reg`
  Deployment; GitLab signs its tokens with the key in Secret `ssl-key`. **Pages:** port 8090 behind the
  `*.pages.nrp-nautilus.io` ingress.
- **Placement:** region `us-west`, like `gitlab-db` and `gitlab-reg`, preferring the SDSC nodes. From other regions
  the volume reads several times slower and Gitaly calls time out.
- **Resources:** every container in the namespace sets requests; limits are optional. GitLab requests 12 CPUs and
  16Gi with a 32Gi memory limit, and runs 10 Puma workers (one busy core each) capped at 2048 MB: Enterprise Edition
  workers start at about 1.3 GB, and a lower cap makes the memory watchdog restart them all every few minutes.
- **Readiness:** the probe requests `/-/health` from inside the pod. The image's `gitlab-healthcheck` passes until
  reconfigure has rendered its settings, so it would mark the pod ready before anything serves.

To change a setting, edit `base.rb` in ConfigMap `gitlab-config`, then restart with
`kubectl -n gitlab rollout restart deploy/gitlab` (about 5 minutes of downtime). Check the result in the rendered
`/var/opt/gitlab/gitlab-rails/etc/gitlab.yml` inside the pod.

## Upgrading GitLab

1. Pick the next version on the [upgrade path](https://docs.gitlab.com/update/upgrade_paths/) and read its
   [upgrade notes](https://docs.gitlab.com/update/). Never skip a required stop. Before moving past one, wait until
   **Admin > Monitoring > Background migrations** shows nothing pending.
1. If the upgrade could need a rollback, copy the database first, while GitLab is stopped:

   ```bash
   kubectl -n gitlab scale deploy/gitlab --replicas=0
   kubectl -n gitlab exec gitlab-db-0 -c postgres -- psql -U postgres \
     -c "create database gitlab_before_upgrade template gitlab_production owner gitlab"
   ```

   Drop the copy once the upgrade is confirmed.

1. Set the new tag on both containers; the Deployment restarts the pod (strategy Recreate), which runs
   `gitlab-ctl reconfigure` and the database migrations before starting:

   ```bash
   kubectl -n gitlab set image deploy/gitlab gitlab=gitlab/gitlab-ee:<version>-ee.0 host-keys=gitlab/gitlab-ee:<version>-ee.0
   kubectl -n gitlab logs -f deploy/gitlab -c gitlab   # wait for "gitlab Reconfigured!"
   ```

1. Check the sign-in page, a `git clone` over SSH, a Pages site, a registry login and the agent endpoint (see below).
1. Upgrade the registry to the version that release ships: it is set in `config/software/registry.rb` of
   [omnibus-gitlab](https://gitlab.com/gitlab-org/omnibus-gitlab/-/blob/19.1.9+ee.0/config/software/registry.rb) at
   the same tag (19.1.9 ships v4.40.1). The registry stores images in S3 without a metadata database, so the update is
   a rolling image change:

   ```bash
   kubectl -n gitlab set image deploy/gitlab-reg registry=registry.gitlab.com/gitlab-org/build/cng/gitlab-container-registry:v<version>-gitlab
   ```

1. Move the [AI Gateway](#gitlab-duo-self-hosted) to the newest `self-hosted-v<major>.<minor>.*-ee` tag of the new
   GitLab version (a patch release may have no AI Gateway build of its own):

   ```bash
   kubectl -n gitlab set image deploy/ai-gateway ai-gateway=registry.gitlab.com/gitlab-org/modelops/applied-ml/code-suggestions/ai-assist/model-gateway:self-hosted-v<version>-ee
   ```

Use version tags in the manifests, not digests.

## Backups

The image has no scheduler, so the container command starts busybox `crond` with one job: `gitlab-backup create` at
04:00 Pacific, skipping `ci_secure_files`. The tarball (about 250 GB) is uploaded to the Google Cloud Storage bucket
`nautilus-gitlab`, and local copies older than two days are deleted. The upload goes through the bucket's
S3-compatible API (`provider` `AWS` with endpoint `storage.googleapis.com` and the bucket's HMAC keys) in 256 MiB parts,
so a dropped connection retries one part instead of losing the whole tarball. The bucket deletes objects after 95 days.

The job writes a start line, its errors and an exit line to `/var/opt/gitlab/backup.log`, on the state volume so the
history survives restarts. `gitlab-secrets.json` and the SSH host keys are not part of the tarball; restoring needs
them too.

## Kubernetes integration and agents

The GitLab agent server (KAS) runs in the GitLab pod (`gitlab_kas['enable'] = true` in `base.rb`).
Agents connect to `wss://gitlab.nrp-nautilus.io/-/kubernetes-agent/` and CI/CD jobs reach them through
`https://gitlab.nrp-nautilus.io/-/kubernetes-agent/k8s-proxy/`; the pod's nginx serves both paths, and the ingress
carries the WebSockets. KAS has the same version as GitLab, so it moves with each upgrade; agents should be updated to
the same version. Its keys are in `gitlab-secrets.json`.

Users install the agent in their own namespace with namespace-scoped rights (the chart's default `cluster-admin`
binding is turned off), as described in [K8s GitLab Integration](/documentation/userdocs/development/k8s-integration/).
The older certificate-based integration stays available through the `certificate_based_clusters` feature flag.

To check KAS: `gitlab-ctl status gitlab-kas` in the pod, and a plain request to the agent endpoint, which answers
`426 Upgrade Required` when the path works:

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://gitlab.nrp-nautilus.io/-/kubernetes-agent/
```

## GitLab Duo Self-Hosted

GitLab Duo runs on the NRP-managed LLMs. Three parts are involved:

- **AI Gateway:** Deployment and Service `ai-gateway` in the `gitlab` namespace, from GitLab's
  `model-gateway:self-hosted-v<version>-ee` image. One container serves the AI Gateway on HTTP port 5052 and the
  GitLab Duo Agent Platform service on gRPC port 50052. It validates GitLab's tokens against
  `https://gitlab.nrp-nautilus.io/oauth/discovery/keys` and sends model requests to the model endpoint. Its four JWT
  keys (RSA 2048) are in Secret `ai-gateway-jwt`. GitLab reaches it in-cluster, set under
  **Admin > GitLab Duo > Change configuration**:
  - **Local AI Gateway URL:** `http://ai-gateway.gitlab.svc.cluster.local:5052`
  - **Local URL for the GitLab Duo Agent Platform service:** `ai-gateway.gitlab.svc.cluster.local:50052`, with TLS
    off.

  The host is also in the outbound local-request allowlist (**Admin > Settings > Network > Outbound requests**):
  the Duo health check connects to it like a webhook would, while Duo requests themselves are allowed to reach the
  local network.
- **Model:** the self-hosted model "Service" (**Admin > GitLab Duo > Configure models for GitLab Duo**) has endpoint
  `https://ellm.nrp-nautilus.io/v1`, identifier `custom_openai/service` and an LLM API token, and every Duo feature
  uses it. `service` answers from `deepseek-v4-flash` and falls back through the other models (see
  [Managing models](/documentation/admindocs/ai/managing_models/#fallback-chains-across-models)).
- **Runner:** foundational flows run on Deployment `gitlab-runner-duo`, an instance runner that takes only jobs tagged
  `gitlab--duo` and runs them with the Kubernetes executor in the `gitlab` namespace. Its token is key `duo` in Secret
  `gitlab-runner-token`.

To check the setup, use the health check on **Admin > GitLab Duo**, or in the GitLab pod:

```bash
gitlab-rake "gitlab:duo:verify_self_hosted_setup[<admin username>]"
```

That task probes `<endpoint>/v1/models` and so reports a 404 for an endpoint that already ends in `/v1`; the
connection test on the model's page in the admin area goes through the AI Gateway the way Duo does.

The model connection test and `/oauth/discovery/keys` decrypt the instance's Cloud Connector signing keys
(`cloud_connector_keys`). If those were encrypted with keys no longer in `gitlab-secrets.json`, both fail with
`ActiveRecord::Encryption::Errors::Decryption`; delete the rows and create new keys with
`CloudConnector::Keys.create_new_key!` in `gitlab-rails runner`.
