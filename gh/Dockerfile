# Keep both FROM digests identical.
FROM alpine:3.25@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc AS gh
# Dependabot does not track these: bump all three from the release's gh_<version>_checksums.txt.
ARG GH_VERSION=2.107.0
ARG GH_SHA256_AMD64=3ff57ee1d323cf8ccb836f8fa4e59b9490aec0ebf596478e90f2ddd796bbb270
ARG GH_SHA256_ARM64=2aa49071b5cc4665ae6f3af7d513f874fa9a648daf0aa4107f0630444ffbca1f
RUN apk add --no-cache ca-certificates curl
RUN set -eu; \
    case "$(apk --print-arch)" in \
      x86_64) arch=amd64; sum="$GH_SHA256_AMD64" ;; \
      aarch64) arch=arm64; sum="$GH_SHA256_ARM64" ;; \
      *) echo "Unsupported architecture: $(apk --print-arch)" >&2; exit 1 ;; \
    esac; \
    curl -fsSL -o /tmp/gh.tgz \
      "https://github.com/cli/cli/releases/download/v${GH_VERSION}/gh_${GH_VERSION}_linux_${arch}.tar.gz"; \
    echo "${sum}  /tmp/gh.tgz" | sha256sum -c -; \
    tar -xozf /tmp/gh.tgz -C /tmp "gh_${GH_VERSION}_linux_${arch}/bin/gh"; \
    mv "/tmp/gh_${GH_VERSION}_linux_${arch}/bin/gh" /usr/local/bin/gh

FROM alpine:3.25@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc
# gh runs git for repo detection, pr checkout and repo clone.
RUN apk add --no-cache git ca-certificates
COPY --from=gh /usr/local/bin/gh /usr/local/bin/gh
# `user: host` has no home; gh's config lands in /tmp and dies with the container.
# GH_TELEMETRY=false also keeps gh from writing a device-id under HOME.
ENV HOME=/tmp \
    GH_NO_UPDATE_NOTIFIER=1 \
    GH_TELEMETRY=false
RUN gh --version
WORKDIR /work
