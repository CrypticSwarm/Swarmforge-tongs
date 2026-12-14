# Swarmforge Tongs

Standalone [Swarmforge](https://github.com/CrypticSwarm/Swarmforge) tongs.

A **tong** is a container Swarmforge runs to hold something that should not sit
where it is used, usually a credential. It comes in two kinds:

- **Sidecar:** Swarmforge starts it alongside the anvil, the container the agent
  works in. It exposes an MCP server the agent calls over the session network.
- **`run` tong:** a one-off tool you start by hand with `swarmforge run`. No
  anvil starts or reaches it, and it serves no MCP.

The tong definition schema, discovery layers, secret providers, and approval gate
are documented [upstream][sf-tongs].

[sf-tongs]: https://github.com/CrypticSwarm/Swarmforge#tongs-sidecar-processes

## Tongs in this repo

| Tong | Status | Holds | Interface |
| --- | --- | --- | --- |
| [`asana`](asana/) | built | Asana token; no mounts | `mcp` |
| [`docker-broker`](docker-broker/) | built | docker socket; no workspace mount | `mcp` |
| [`gh`](gh/) | built | GitHub token; workspace `rw` | none (`run` tong) |
| [`git-signing`](git-signing/) | built | commit signing key; workspace `rw` | `mcp` |
| [`github`](github/) | built | GitHub token; workspace `rw` | `mcp` |
| [`pulumi`](pulumi/) | built | Pulumi access token; workspace `rw` | none (`run` tong) |

Each top-level directory is one self-contained tong with its own build, tests, and
`Dockerfile`.

## Building and testing

```sh
make list      # show discovered tongs
make build     # compile every tong
make test      # test every tong
make images    # docker build every tong image
make clean     # remove every tong's build output
```

Scope a target to one tong with `TONG=<dir-name>`, or run `build`, `test`, `image`,
or `clean` inside the tong's directory:

```sh
make test TONG=git-signing
cd git-signing && make test
```

## Enabling a tong

Tongs here are not auto-discovered. Build the image, then copy its definition into
a layer:

```sh
make image TONG=<tong-name>                                  # builds swarmforge-tong-<tong-name>:latest
cp <tong-name>/<tong-name>.tong.yaml ~/.swarmforge/tongs/<tong-name>.yaml
```

- If the tong needs secrets, first configure `~/.swarmforge/secret-providers.yaml`,
  then point the copy's `${secret:...}` references at your own vault. The committed
  ones are placeholders.
- A published tong can be pulled instead of built; its README's "Enabling it"
  section names the repository. Pin it by digest (`image: ...@sha256:...`), since
  an approval of `:latest` covers whatever it later points to.
- The user layer (`~/.swarmforge/tongs/`) skips the approval gate; a
  workspace-sourced copy prompts on first run.

Then start the anvil as usual. A `run` tong is never started with the anvil; run
it from inside the checkout instead, and the arguments after its name go to the
tool:

```sh
swarmforge run <tong-name> [args...]
```

## Contributing

[`AGENTS.md`](AGENTS.md) holds the repo conventions, how to add a tong, and the
security rules every tong follows.
