SHELL := /bin/bash
.SHELLFLAGS := -euo pipefail -c

IMG ?= swarmforge-tong-gh:latest

.PHONY: build test test-e2e image publish clean

# Nothing to compile or unit test: the tong is only its image.
build test clean:
	@:

# Needs docker. Runs as a non-root uid, as `user: host` does.
# The dummy GH_TOKEN only passes gh's login check; --network none keeps it from reaching GitHub.
# Setting gh-resolved does what `gh repo set-default` would, without the API.
test-e2e: image
	docker run --rm --network none --user "$$(id -u):$$(id -g)" --env GH_TOKEN=unused $(IMG) \
		sh -euc 'gh --version; git --version; cd "$$(mktemp -d)"; git init -q; \
			git remote add origin https://github.com/octo-org/octo-repo.git; \
			git config remote.origin.gh-resolved base; \
			test "$$(gh repo set-default --view)" = octo-org/octo-repo'

image:
	docker build -t $(IMG) .

# Needs `docker login` and a multi-platform buildx builder.
# REPO from the environment is refused, so a stray export cannot redirect a bare `make publish`.
TAGS ?= latest
PLATFORMS ?= linux/amd64,linux/arm64

publish:
	@if [ "$(origin REPO)" != "command line" ] || [ -z "$(REPO)" ]; then \
		echo "publish: pass REPO=<namespace>/<repository> on the command line" >&2; exit 1; \
	fi
	docker buildx build --platform $(PLATFORMS) $(foreach t,$(TAGS),--tag $(REPO):$(t)) --push .
