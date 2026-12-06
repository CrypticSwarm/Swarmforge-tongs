# AGENTS.md

Complete working rules for this repo. Nothing here requires reading another file
first. Applies repo-wide unless a nested `AGENTS.md` in a tong directory
overrides it.

## What this repo is

Standalone tongs for [Swarmforge](https://github.com/CrypticSwarm/Swarmforge). A
**tong** is a Swarmforge-managed sidecar container started alongside the anvil
(the harness container the agent runs in), holding something the agent must not
touch, usually credentials, and exposing an MCP server the agent calls over
the session network. A `lifecycle: run` tong is instead a one-off tool the user
starts with `swarmforge run`; no anvil reaches it and it serves no MCP.

Each top-level directory is one tong. The root holds only documentation and a
`Makefile` that recurses into tong directories.

## Prose conventions

These apply across the whole repo. Subdirectories can add their own `AGENTS.md` for conventions that only apply there.

- No agent attribution trailers on commits or PR bodies: no `Co-Authored-By` or `Generated with`.
- READMEs cover how to run and use the project, with short examples. Leave out project history and design rationale.
- Merge-conflict commits: list what each side changed, then how the conflict was resolved.
- Keep docs (READMEs, specs, PR bodies) short and direct. Use lists and short sentences, not long prose.
- Name variables and functions so the code explains itself.
- Comment only what nearby code can't show, such as a non-obvious constraint or the reason for a workaround. Keep these comments to one line where possible.

## The one hard constraint

**Each top-level directory is a standalone tong.** Never couple the root to a
tong directory, or two tong directories to each other:

- No root `package.json`, `tsconfig.json`, lockfile, or shared `node_modules`.
- No `../` imports, no symlinks into a sibling, no `shared/` or `common/`
  directory.
- Duplicate scaffolding instead. The duplication is the point: a tong must
  survive `cp -r <tong>/ elsewhere/ && git init` unchanged.

This keeps monorepo-vs-multi-repo an open question — splitting later is a
`git mv`, not a refactor. If you are about to add a third kind of file at the
root, that is a design change to raise rather than do.

## Tong directory layout

```
<tong-name>/
  <tong-name>.tong.yaml   # Swarmforge tong definition — example, not installed
  Dockerfile
  Makefile                # build / test / image / clean — the contract with the root
  README.md
  .gitignore
  package.json            # or whatever the implementation language needs
  tsconfig.json
  src/
  test/
```

## Conventions

| Thing | Convention |
| --- | --- |
| Directory name | `kebab-case`, names the capability (`git-signing`, not `git-tong`) |
| Definition file | `<dir-name>.tong.yaml` |
| Image tag | `swarmforge-tong-<dir-name>:latest` |
| Published repository | `crypticswarm/<dir-name>-tong` on Docker Hub, if the tong publishes at all |
| MCP `interface.name` | the capability, unprefixed (`github`) — it is a DNS alias on the session network |
| Default stack | TypeScript on Node, `@modelcontextprotocol/sdk` over HTTP, `node --test` |

The stack is a default, not a rule — a tong is an image with an MCP port, and
nothing downstream cares what is inside it. A tong in another language just has
to honor the `Makefile` contract.

## Never add a top-level `*.yaml`

Swarmforge tong discovery reads only **top-level** `*.yaml` in a layer's `tongs/`
directory. Definitions live one level down at `<tong-name>/<tong-name>.tong.yaml`
so that checking this repo out — even as `SWARMFORGE_REPO_TONGS_DIR` — does not
auto-install its tongs into every session. A `*.yaml` at the repo root would
break that. Enabling a tong is always an explicit copy into a layer.

The committed definition is an example. Its `${secret:...}` refs are
placeholders; say so in that tong's README so nobody copies a path expecting it
to resolve.

## Adding a tong

1. Create `<tong-name>/`, named for the capability.
2. Write `<tong-name>/<tong-name>.tong.yaml` (one level down — see above).
3. Add a `Makefile` exposing `build`, `test`, `image`, and `clean`. The root
   recurses into these by name. A target that does not apply is a no-op, not an
   error.
4. Add a `Dockerfile`, tagged `swarmforge-tong-<tong-name>:latest` by `image`.
5. Add a `README.md` covering: what the tong holds, the MCP verbs it exposes
   (for a `run` tong, how to run it), every grant it requests and why, and the
   copy-into-a-layer command to enable it.
6. Add a row to the tong table in the root `README.md`.
7. Add `.github/workflows/<tong-name>.yml` — see CI below.
8. Optionally publish it: a `publish` target in the `Makefile` and a `publish`
   job in the workflow — see CI below.

## Tong definitions

`lifecycle`, `image`, and `interface` are required, except that a `run` tong may
omit `interface`; unknown keys are tolerated.
Prefer `lifecycle: session` for anything credential-holding — a `shared` tong
survives across sessions and may not mount the workspace.

Do not restate the full upstream schema in this repo's docs; link to
<https://github.com/CrypticSwarm/Swarmforge#tongs-sidecar-processes> so there is
one source of truth for it.

## Secrets

- Credentials enter a tong only through `env:` `${secret:<provider>:<ref>}`
  references, which the host launcher resolves and streams in over a FIFO. In
  tong code that is a plain `process.env` read.
- Never commit a secret value, bake one into an image, pass one as a build arg,
  or write one to disk at runtime.
- A tong with secret `env:` needs `/bin/sh` in its image — the launcher wraps the
  entrypoint with a shell prologue that reads the secrets off the FIFO.

## Least privilege

- Request only the grants the tong's own capability needs. Do not merge two
  capabilities into one image to avoid creating a directory. The union grant
  defeats the first-run approval prompt that makes grants visible.
- `mounts:` takes only the magic words `workspace[:mode]` and
  `docker-socket[:mode]`; raw host paths are not expressible. Use the narrowest
  mode that works (`workspace:ro` unless writes are required).
- `docker-socket` is full host docker control. If a tong needs it, justify it
  explicitly in that tong's README.
- A tong that only calls a remote API declares no `mounts:` at all.

## Untrusted input

Anything the agent sends an MCP verb is untrusted. Spawn subprocesses without a
shell and pass values as whole argv words; never interpolate a caller value into
a command string, a path, or a flag. Prefer constrained parameter types
(enumerated values) over free-form strings wherever the surface allows it.

## Style

- Shell entrypoints start with `set -euo pipefail`.
- Fail closed. A malformed config or missing required secret stops startup with a
  clear message rather than degrading to a permissive default.

## Testing

```sh
make test                    # every tong
make test TONG=git-signing   # one tong
cd git-signing && make test  # equivalent; each tong's Makefile stands alone
```

`build`, `image`, and `clean` work the same way. Cover the security boundary
first: argv construction, parameter validation, config rejection. Keep `test`
runnable without docker and without a real credential — anything needing a live
container or vault goes behind a separate `test:e2e` target.

## CI

Each tong gets its own workflow, `.github/workflows/<tong-name>.yml`, filtered
to `paths: [<tong-name>/**]` and invoking that tong's `Makefile` through
`make -C <tong-name> <target>`. Never add a workflow that recurses over every
tong: a shared one reintroduces at the CI layer exactly the coupling the
directory layout exists to prevent, and a tong lifted into its own repo should
carry its workflow out with it.

`.github/` is the one root directory GitHub does not let a tong own, so it is an
allowed exception to the layout rule above and not a precedent for other shared
root tooling. It has no bearing on tong discovery, which reads only top-level
`*.yaml` (see above) — `.github/workflows/*.yml` is neither top-level nor in a
`tongs/` directory.

Run the tong's `test-e2e` target in CI even when it is out of `make test`: the
runner has the binaries a developer laptop may not.

A tong with a Docker Hub repository publishes from that same workflow: a
`publish` job, gated on a push to `master` and `needs:` the test jobs, that runs
`make -C <tong-name> publish REPO=<namespace>/<repository> TAGS="latest sha-<12>"`
and records the pushed digest in the run summary. The repository name lives in
the job's `env:`; a tong with no repository simply has no `publish` job.
`publish` in a tong's `Makefile` refuses a `REPO` that was not given on the
command line.

Publishing credentials live only in the `docker-hub` GitHub environment, never in
repository-level secrets. Setting up publishing, once per repository:

1. Create each Docker Hub repository before the first push, so its visibility is
   chosen rather than defaulted.
2. Create a Docker Hub access token with Read & Write scope — no Delete.
3. Create the `docker-hub` environment with its deployment branches restricted
   to `master`, and add `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` to it.
4. Protect `master` so it changes only through reviewed pull requests.

Steps 3 and 4 together are the control: the environment admits only `master`,
and only a review admits code to `master`. The job's `if:` keeps the job from
running anywhere else but guards nothing — a branch can edit it away.

Every `uses:` is pinned to a full commit SHA with its release in a trailing
comment, and every `FROM` to a digest. `.github/dependabot.yml` proposes the
bumps; give a new tong its own `docker` entry there, plus one for its package
manager (`npm` for the default stack), each scoped to its directory.

---

`README.md` is the human-facing overview of this repo. It states no rule that is
not already above, so there is no need to read it before working here.
