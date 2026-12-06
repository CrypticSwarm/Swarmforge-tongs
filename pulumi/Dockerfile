# Keep both FROM digests identical.
FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS pulumi
# Dependabot does not track these: bump all three from the release's pulumi-<version>-checksums.txt.
ARG PULUMI_VERSION=3.279.0
ARG PULUMI_SHA256_X64=4aefe85aec249a7bfe6b6e49b89563cad2405b67eae91e2e45c6b1ce735d54b0
ARG PULUMI_SHA256_ARM64=b7072aee58e0310bcd71cd848f8d2340258199d07b4e65657aa2d22ab598fbd9
RUN apk add --no-cache ca-certificates curl
RUN set -eu; \
    case "$(apk --print-arch)" in \
      x86_64) arch=x64; sum="$PULUMI_SHA256_X64" ;; \
      aarch64) arch=arm64; sum="$PULUMI_SHA256_ARM64" ;; \
      *) echo "Unsupported architecture: $(apk --print-arch)" >&2; exit 1 ;; \
    esac; \
    curl -fsSL -o /tmp/pulumi.tgz \
      "https://github.com/pulumi/pulumi/releases/download/v${PULUMI_VERSION}/pulumi-v${PULUMI_VERSION}-linux-${arch}.tar.gz"; \
    echo "${sum}  /tmp/pulumi.tgz" | sha256sum -c -; \
    tar -xzf /tmp/pulumi.tgz -C /opt pulumi/pulumi pulumi/pulumi-language-nodejs

FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5
RUN apk add --no-cache bash ca-certificates python3
COPY --from=pulumi /opt/pulumi /opt/pulumi
# World-writable for `user: host`; a new volume at plugins/ copies this mode.
RUN mkdir -m 1777 /pulumi-home /pulumi-home/plugins
ENV PATH=/opt/pulumi:$PATH \
    PULUMI_HOME=/pulumi-home \
    PULUMI_SKIP_UPDATE_CHECK=true \
    npm_config_update_notifier=false \
    npm_config_fund=false \
    HOME=/tmp \
    PYTHONDONTWRITEBYTECODE=1
RUN pulumi version
WORKDIR /work
