---
title: Building in Gitlab
description: 'Build container images with CI pipelines on the platform GitLab instance.'
---

To learn how to use containers and Docker on your local machine, refer to our [tutorial section](/documentation/userdocs/tutorial/docker/).

We use our own installation of [GitLab][1] for Source Code Management, [Continuous Integration automation][3],
containers registry and other development lifecycle tasks. It fully uses Nautilus Cluster resources, which provides our users plenty of storage and fast builds.
All data from our GitLab except container images are backed up nightly to Google storage, which means there's almost zero chance that you might lose your code in our repository.

## Step 1: Create a Git repo

1. Open [https://gitlab.nrp-nautilus.io][4], click **Authentik**, and log in the same way as on the [NRP portal](https://nrp.ai). GitLab creates your account the first time.
   - You need to be in an NRP namespace or group first. If you aren't, you get a "Permission denied" page: see [Getting access](/documentation/userdocs/start/getting-started/).
   - If you already have a GitLab account, keep signing in the way you do now.
1. Use GitLab for storing your code like any git repository. Here's [GitLab basics guide][5].
1. [Create a new project][project] in your GitLab account

## Step 2: Use Containers Registry

What makes GitLab especially useful for kubernetes cluster in integration with
Containers Registry. You can store your containers directly in our cluster and
avoid slow downloads from [DockerHub][dockerhub] (although you're still free to do that as well).

If you wish to use our registry, in your <https://gitlab.nrp-nautilus.io> project go to `Deploy -> Container Registry` menu and read instructions on how to use one.

## Step 3: Continuous Integration automation

To fully unleash the GitLab powers, introduce yourself to [Continuous Integration automation][3] and more advanced [DevOps article][6].

1. Create the `.gitlab-ci.yml` file in your project, see [Quick start guide][quickstart]. The runners are already configured.  
   There's a list of CI templates available for most common languages.
1. If you need to build your Dockerfile and create a container from it, use the template in [Build a container image](#build-a-container-image).
1. Go to `Build -> Jobs` tab to see in amazement your job running and image being uploaded to your registry.
1. From the `Deploy -> Container Registry` tab get the URL of your image to be included in your pod definition:

```yaml
spec:
  containers:
    - name: my-container
      image: gitlab-registry.nrp-nautilus.io/<your_group>/<your_project>:<optional_tag>
```

If the project is private, let your pods pull the image with a deploy token: see [Private Repos](/documentation/userdocs/development/private-repos/).

## Build a container image

To build the `Dockerfile` at the top of your repository and push the image to your project's registry, send the job to the Docker runner with `tags: [docker]` and use plain `docker build`, as you would on your own machine:

```yaml
build-image:
  tags: [docker]
  image: docker:28-cli
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker build -t "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA" -t "$CI_REGISTRY_IMAGE:latest" .
    - docker push --all-tags "$CI_REGISTRY_IMAGE"
```

Every CI job runs in its own virtual machine. On the Docker runner that machine also runs a Docker daemon next to your job, and `DOCKER_HOST` already points at it, so the job needs no `services:` entry. Don't add `docker:dind` as a service yourself: that second daemon can't start, because the runner's daemon already holds its port, but the 48Gi of memory it asks for is still set aside for your job.

The Docker daemon gets 8 CPUs and 48Gi of memory, and keeps images and build layers in that memory, so a build can hold about 24G of them at once. The job's own container, where `script:` runs, gets 4 CPUs and 4Gi. A job can't change these sizes.

The Docker runner runs three jobs at a time for the whole GitLab instance, so at busy times a job waits in `pending` before it starts. If many people build at once, for example a class before a deadline, or a build needs more than the sizes above, build with [Kaniko](#build-without-docker-kaniko) on the default runner instead.

[More advanced example][portal_example]

## Build without Docker: Kaniko

Jobs without a tag run on the default runner. It has no Docker daemon and isn't privileged, but [Kaniko](https://github.com/osscontainertools/kaniko) builds a `Dockerfile` there, and those jobs don't wait for the Docker runner's three slots. Adjust this `.gitlab-ci.yml` template (remove `--cache=true` if you don't need layer caching):

```yaml
image: ghcr.io/osscontainertools/kaniko:debug

stages:
  - build-and-push

build-and-push-job:
  stage: build-and-push
  variables:
    GODEBUG: 'http2client=0'
    FF_KANIKO_RESUME_BLOB_DOWNLOADS: 'true'
  script:
    - echo "{\"auths\":{\"$CI_REGISTRY\":{\"username\":\"$CI_REGISTRY_USER\",\"password\":\"$CI_REGISTRY_PASSWORD\"}}}" > /kaniko/.docker/config.json
    - /kaniko/executor --cache=true --push-retry=10 --context $CI_PROJECT_DIR --dockerfile $CI_PROJECT_DIR/Dockerfile --destination $CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA --destination $CI_REGISTRY_IMAGE:latest
```

The above Kaniko builder [has severe speed problems pushing to GitLab](https://gitlab.com/gitlab-org/gitlab/-/issues/241996#note_1524123148), which is resolved by setting the environment variable `GODEBUG="http2client=0"`.

Each job on the default runner runs in its own virtual machine. By default it gets 4 CPUs, 8Gi of memory and 50Gi of ephemeral storage. A job that needs more asks for it in its `variables`, up to the runner's caps:

| Variable                                                                      | Default   | Cap    |
| ----------------------------------------------------------------------------- | --------- | ------ |
| `KUBERNETES_CPU_REQUEST` / `KUBERNETES_CPU_LIMIT`                             | 1 / 4     | 2 / 12 |
| `KUBERNETES_MEMORY_REQUEST` / `KUBERNETES_MEMORY_LIMIT`                       | 8Gi / 8Gi | 50Gi   |
| `KUBERNETES_EPHEMERAL_STORAGE_REQUEST` / `KUBERNETES_EPHEMERAL_STORAGE_LIMIT` | 0 / 50Gi  | 1Ti    |

Image builds are the usual reason to raise them. Kaniko writes every layer to the pod's disk, and a build that unpacks a large archive holds it several times at once. A build that goes over its ephemeral-storage limit is evicted with `Container build exceeded its local ephemeral storage limit`, and one that runs out of memory ends with exit code 137. Set the request and the limit of ephemeral storage to the same value, so that the job is placed on a node with that much disk (see [Adjust ephemeral-size to your data volume](/documentation/userdocs/running/io-jobs/#adjust-ephemeral-size-to-your-data-volume-otherwise-pod-can-be-killed-by-kubernetes)), and ask for what the build uses, because the nodes' disks are shared.

`--compressed-caching=false` keeps large builds within their memory: Kaniko no longer holds each compressed layer in memory, at the cost of compressing it again from disk. `FF_KANIKO_RESUME_BLOB_DOWNLOADS`, set in the template above, continues a base-image layer download where a dropped connection cut it; without it the build ends with `failed to get filesystem from image: unexpected EOF`.

## Deploy from CI/CD to your namespace

To let CI/CD jobs deploy to your namespace, for example to roll out each new image, connect the
[GitLab agent for Kubernetes](/documentation/userdocs/development/k8s-integration/) to your namespace.

## Multiarch builds

Nautilus has several ARM64 nodes, which can only run images built for ARM64.

On the Docker runner, `docker buildx` builds the image for several architectures in one job and pushes them under one name, so the same image path works on both kinds of node. It runs the ARM64 steps under emulation, so they take longer than the AMD64 ones:

```yaml
build-image:
  tags: [docker]
  image: docker:28-cli
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker buildx create --driver docker-container --bootstrap --use
    - docker buildx build --push --provenance=false --platform linux/amd64,linux/arm64 -t "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA" -t "$CI_REGISTRY_IMAGE:latest" .
```

Use the Docker runner for these. Kaniko can't build ARM64 images here: the CI jobs run on AMD64 nodes without emulation, so the first `RUN` step of an ARM64 build fails with `exec format error`.

## Build better containers

Make yourself familiar with [Docker containers best practices](https://www.docker.com/blog/intro-guide-to-dockerfile-best-practices).

Use [multi-stage builds](https://docs.docker.com/develop/develop-images/multistage-build) when necessary.

## Use S3 to store large files collections and access those during builds

Refer to [S3 documentation](/documentation/userdocs/storage/ceph-s3/#using-s3-in-gitlab-ci).

## Other development information

Read [the Guide](https://guide.esciencecenter.nl) from the Netherlands eScience Center for best practices in developing academic code.

Also a [thesis on measuring container registry performance](https://atlarge-research.com/pdfs/Petar_Galic_Master_Thesis_14_12_2020.pdf).

[1]: https://about.gitlab.com/what-is-gitlab/
[3]: https://docs.gitlab.com/ee/ci/
[4]: https://gitlab.nrp-nautilus.io
[5]: https://docs.gitlab.com/ee/gitlab-basics/
[6]: https://about.gitlab.com/blog/2023/06/27/efficient-devsecops-workflows-with-rules-for-conditional-pipelines/
[dockerhub]: https://docs.docker.com/docker-hub/
[project]: https://docs.gitlab.com/ee/user/project/working_with_projects.html#create-a-project
[registry]: https://docs.gitlab.com/ee/user/project/container_registry.html
[quickstart]: https://docs.gitlab.com/ce/ci/quick_start/
[portal_example]: https://gitlab.nrp-nautilus.io/prp/k8s_portal/blob/master/.gitlab-ci.yml
