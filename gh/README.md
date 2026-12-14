# gh

A [Swarmforge](https://github.com/CrypticSwarm/Swarmforge) `run` tong: the GitHub
CLI in a container that sees only the checkout and its own token.

It is a tool you run by hand, not a sidecar. No anvil starts it or reaches it, and
it serves no MCP verbs.

## What it holds

- A GitHub token, from a `${secret:...}` reference.

The image ships `gh` and `git`, which `gh` runs to read the checkout's remotes.

## Usage

```sh
swarmforge run gh pr list
swarmforge run gh pr checkout 123
swarmforge run gh issue list --label bug
```

Arguments after `gh` go to the CLI.

`gh pr checkout` fetches over the checkout's own remotes, so the one it uses must
be an https URL: the image has no ssh.

## Grants it requests, and why

| Grant | Why |
| --- | --- |
| `lifecycle: run` | A one-off foreground tool, removed when it exits. |
| `env: GH_TOKEN` | Authenticates `gh` to GitHub. |
| `mounts: workspace:rw` | `gh pr checkout` and `gh repo clone` write to the checkout. |
| `user: host` | Files it writes to the checkout are yours. |

No volume: nothing needs to persist, and a persisted `gh` config would keep
credentials. No `docker-socket`. It has outbound network access, which the GitHub
API needs.

`git` runs the checkout's hooks and config with `GH_TOKEN` in its environment, so
run the tong only in a checkout whose `.git` you trust.

## Enabling it

```sh
make image TONG=gh                          # swarmforge-tong-gh:latest
cp gh/gh.tong.yaml ~/.swarmforge/tongs/gh.yaml
```

Then **edit the copy**. The `REPLACE-ME` secret reference is a placeholder and
will not resolve.

```yaml
env:
  GH_TOKEN: ${secret:op:op://Private/gh-tong/token}
```

If you are already logged in to `gh` on the host, a provider that runs
`["gh", "auth", "token"]` in `~/.swarmforge/secret-providers.yaml` is a simple
source for the token.

To pull instead of build, use
[`crypticswarm/gh-tong`](https://hub.docker.com/r/crypticswarm/gh-tong)
(`linux/amd64`, `linux/arm64`), pinned by digest:

```sh
docker buildx imagetools inspect crypticswarm/gh-tong:latest --format '{{.Manifest.Digest}}'
docker pull crypticswarm/gh-tong@sha256:<digest>
```

```yaml
image: crypticswarm/gh-tong@sha256:<digest>
```

## Testing

```sh
make test-e2e   # needs docker: builds the image and runs it as your uid, offline
```

`build` and `test` are no-ops; the image is the whole tong.
