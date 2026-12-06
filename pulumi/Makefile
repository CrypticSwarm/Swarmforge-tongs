SHELL := /bin/bash
.SHELLFLAGS := -euo pipefail -c

IMG ?= swarmforge-tong-pulumi:latest

.PHONY: build test test-e2e image publish clean

# Nothing to compile or unit test: the tong is only its image.
build test clean:
	@:

# Needs docker. Runs as a non-root uid over a fresh plugins volume, as `user: host` and the definition do.
test-e2e: image
	docker run --rm --user "$$(id -u):$$(id -g)" --mount type=volume,target=/pulumi-home/plugins $(IMG) \
		sh -euc 'pulumi version; pulumi login file:///tmp; touch /pulumi-home/plugins/probe; pulumi plugin ls'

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
