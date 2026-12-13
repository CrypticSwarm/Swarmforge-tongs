SHELL := /bin/bash
.SHELLFLAGS := -euo pipefail -c

IMG ?= swarmforge-tong-docker-broker:latest

.PHONY: build test test-e2e image clean

# The touch stops make re-running this on every target.
node_modules: package.json
	@if [ -f package-lock.json ]; then npm ci; else npm install; fi
	@touch node_modules

build: node_modules
	npm run build

# No docker, no network.
test: node_modules
	npm test

# Needs `docker`; skips when it is missing.
test-e2e: node_modules
	npm run test:e2e

image:
	docker build -t $(IMG) .

clean:
	rm -rf dist node_modules
