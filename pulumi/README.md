# pulumi

A [Swarmforge](https://github.com/CrypticSwarm/Swarmforge) `run` tong: the Pulumi
CLI in a container that sees only the checkout and the credentials you give it.

It is a tool you run by hand, not a sidecar. No anvil starts it or reaches it, and
it serves no MCP verbs.

## What it holds

- A Pulumi Cloud access token, from a `${secret:...}` reference.
- Whatever cloud provider credentials you add to the copy's `env:` the same way,
  such as `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`.

The image ships the Pulumi CLI and its Node.js language host, so it runs Pulumi
programs written in TypeScript or JavaScript.

## Usage

```sh
swarmforge run pulumi install
swarmforge run pulumi preview --stack dev
cd infra && swarmforge run pulumi up --stack dev   # runs in /workspace/infra
```

Arguments after `pulumi` go to the CLI.

## Grants it requests, and why

| Grant | Why |
| --- | --- |
| `lifecycle: run` | A one-off foreground tool, removed when it exits. |
| `env: PULUMI_ACCESS_TOKEN` | Reaches the Pulumi Cloud backend. |
| `mounts: workspace:rw` | `pulumi install` writes `node_modules`, and stack commands write `Pulumi.<stack>.yaml`. |
| `mounts: volume:plugins:/pulumi-home/plugins` | Keeps downloaded provider plugins between runs. Only plugins: anything else under `PULUMI_HOME`, such as `credentials.json`, is removed with the container. |
| `user: host` | Files it writes to the checkout are yours. |

No `docker-socket`. It has outbound network access, which Pulumi Cloud and cloud
provider APIs need.

## Enabling it

```sh
make image TONG=pulumi                              # swarmforge-tong-pulumi:latest
cp pulumi/pulumi.tong.yaml ~/.swarmforge/tongs/pulumi.yaml
```

Then **edit the copy**. The `REPLACE-ME` secret reference is a placeholder and
will not resolve.

```yaml
env:
  PULUMI_ACCESS_TOKEN: ${secret:op:op://Private/pulumi-tong/access-token}
```

To pull instead of build, use
[`crypticswarm/pulumi-tong`](https://hub.docker.com/r/crypticswarm/pulumi-tong)
(`linux/amd64`, `linux/arm64`), pinned by digest:

```sh
docker buildx imagetools inspect crypticswarm/pulumi-tong:latest --format '{{.Manifest.Digest}}'
docker pull crypticswarm/pulumi-tong@sha256:<digest>
```

```yaml
image: crypticswarm/pulumi-tong@sha256:<digest>
```

## Testing

```sh
make test-e2e   # needs docker: builds the image and runs it as your uid
```

`build` and `test` are no-ops; the image is the whole tong.
