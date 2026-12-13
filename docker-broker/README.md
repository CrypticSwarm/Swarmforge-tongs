# docker-broker

A [Swarmforge](https://github.com/CrypticSwarm/Swarmforge) tong that runs a
configured set of docker tasks, such as a build or a test suite, for the agent.

## What it holds

The host **docker socket**. Each verb spawns a short-lived worker container
through it, so the anvil can build and test without holding the socket. No verb
accepts an image, a mount, or a raw `docker` argument.

## MCP verbs

Reached at `http://docker-broker:8080/mcp` on the session network.

The verbs are not fixed: each one is a command in `broker.config.yaml`, baked into
the image at `/etc/swarmforge/broker.config.yaml`. The committed config is an
example with two verbs:

| Verb | Params | What it does |
| --- | --- | --- |
| `build` | `production?` | Runs `npm run build` on the workspace; `production` sets `NODE_ENV=production`. |
| `test` | `suite?`: `unit`, `integration`, or `e2e` | Runs `npm test` on a read-only workspace, optionally one suite. |

A verb runs its worker to completion and returns its exit status and output, each
stream capped at 1 MiB.

### Config model

```yaml
name: docker-broker
allowed_images:                 # the entire image allowlist
  - node:26-alpine
commands:
  - name: build                 # MCP tool name
    description: ...            # shown to the agent
    image: node:26-alpine       # must be in allowed_images
    mounts: [workspace:/work]   # only the `workspace` magic word (never the socket)
    workdir: /work
    command: [npm, run, build]  # base argv inside the container
    env: { CI: "1" }
    resources: { memory: 1g }
    networks: []                # docker networks to join; empty means docker's default bridge
    params:
      - name: production        # exposed as an MCP input
        type: boolean           # toggles a fixed effect when true
        when_true:
          env: { NODE_ENV: production }
      - name: target
        type: enum              # picks a value from a fixed set
        values: [app, lib]
        env_var: TARGET         # or `append_value: true` to append it as a token
```

The broker checks the config at startup and refuses to start if any rule fails:

- Every command image is listed in `allowed_images`. There is no arbitrary-image
  verb.
- A worker mounts only `workspace[:<target>][:<mode>]`: never the docker socket,
  never a raw host path. The target defaults to `/workspace`.
- A param is `boolean` or `enum`. A `boolean` must declare a non-empty
  `when_true` (`append_command` and/or `env`). An `enum` takes a value from its
  fixed `values`, through exactly one of `append_value: true` or `env_var`.
- There is no free-form string param; list the allowed values in an `enum`.

Values reach the worker as whole argv words, and `docker` is spawned without a
shell.

The broker does not check `networks`: a worker joins only the networks its command
lists, or docker's default bridge if none, so listing `host` or the session network
gives it that network's reach.

## Grants it requests, and why

| Grant | Why |
| --- | --- |
| `mounts: [docker-socket]` | Starts each verb's worker through the host docker daemon. |
| `lifecycle: session` | Workers mount this session's workspace. A `shared` tong outlives the session and gets no workspace path. |

`docker-socket` is full control of the host's docker daemon, equivalent to root on
the host. The broker is the only thing that holds it: the agent reaches it only
through the configured verbs, and the config cannot hand the socket to a worker.
Review `broker.config.yaml` as you would any code that runs with that access.

No `workspace` mount and no `env:`. For a `session` tong that mounts
`docker-socket`, the launcher sets `SWARMFORGE_WORKSPACE_HOST_PATH` to the
workspace's host path, which the broker uses for workers' `workspace` mounts.

The tong definition schema is documented
[upstream](https://github.com/CrypticSwarm/Swarmforge#tongs-sidecar-processes).

## Enabling it

```sh
make image TONG=docker-broker                       # swarmforge-tong-docker-broker:latest
cp docker-broker/docker-broker.tong.yaml ~/.swarmforge/tongs/docker-broker.yaml
```

The user layer (`~/.swarmforge/tongs/`) skips the approval gate; a
workspace-sourced copy prompts on first run.

To pull instead of build, use
[`crypticswarm/docker-broker-tong`](https://hub.docker.com/r/crypticswarm/docker-broker-tong)
(`linux/amd64`, `linux/arm64`), pinned by digest:

```sh
docker buildx imagetools inspect crypticswarm/docker-broker-tong:latest --format '{{.Manifest.Digest}}'
docker pull crypticswarm/docker-broker-tong@sha256:<digest>
```

```yaml
image: crypticswarm/docker-broker-tong@sha256:<digest>
```

The published image bakes the committed `broker.config.yaml`: the two verbs in
the table above.

## Changing the verbs

Replace the baked config with the verbs your project needs, and pin each image by
digest. The committed example's `node:26-alpine` is not pinned. Either:

- edit `broker.config.yaml` and rebuild with `make image`, or
- build an image that copies your config to a trusted path, and set
  `BROKER_CONFIG` to it.

Never point `BROKER_CONFIG` at a path the workspace can write: anyone who can edit
the config chooses what runs with the socket.

## Building and testing

```sh
make build      # compile TypeScript
make test       # unit tests: no docker, no network
make test-e2e   # spawns real workers; needs docker, skips without it
make image      # docker build
make clean
```
