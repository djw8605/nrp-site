---
title: JupyterHub Service
description: "Sign in to the hosted JupyterHub service, pick an environment, and run notebooks without managing Kubernetes."
---

## [JupyterHub](https://jupyterhub-west.nrp-nautilus.io) on Nautilus

We provide a hosted [JupyterHub](https://jupyterhub-west.nrp-nautilus.io) service running in the NRP.
Using the hosted JupyterHub which is convenient if you need to quickly run your workflow and do not want to learn
Kubernetes. Simply follow the above link (or [https://jupyterhub-west.nrp-nautilus.io](https://jupyterhub-west.nrp-nautilus.io)) and use your institutional credentials to login using CILogon.
Choose the hardware specs to spawn your instance. Once authenticated you can run Jupyter notebooks as usual.

Your persistent home folder initially will be limited to 5GB. If you need more, you can request it to be extended.

:::note[Idle Jupyter Notebooks]
Your Jupyter container will shut down 1hr after your browser disconnects from it. If you need your job to keep running, don't close the browser window.
You could either use a desktop with a persistent Internet connection or only use this for testing your code.
:::

:::note[Services in your namespace]
Notebooks run in the hub's shared `jupyterlab` namespace, and namespaces are isolated from each other, so a notebook
can't connect to a database or other service in your own namespace. To work with one, run your notebook in your
namespace instead, as a [Jupyter pod](/documentation/userdocs/jupyter/jupyter-pod/) or with
[your own JupyterHub](/documentation/userdocs/jupyter/jupyterhub/). Allowing `jupyterlab` with a
[NetworkPolicy](/documentation/userdocs/running/ingress/#exposing-to-other-namespaces) would open the service to every user of the hub.
:::

## Available Images

Available images are described in the [scientific images section](/documentation/userdocs/running/sci-img/).

If you need more, proceed to [Step by Step Tensorflow with Jupyter](/documentation/userdocs/jupyter/jupyter-pod).
