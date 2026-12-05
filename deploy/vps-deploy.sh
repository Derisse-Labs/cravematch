# Runs on the VPS, piped in by .github/workflows/deploy.yml with
# GHCR_USER, GHCR_TOKEN, IMAGE, SHA and APP_DIR set in front of it.
# Rollback by hand: set IMAGE_TAG=<older sha> in $APP_DIR/.env, then `docker compose up -d`.
set -euo pipefail
cd "$HOME/$APP_DIR"

# A throwaway Docker config: the job's token is used once and never stored,
# and a stale ghcr.io login in ~/.docker/config.json cannot get in the way.
export DOCKER_CONFIG=$(mktemp -d)
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin >/dev/null

prev=$(sed -n 's/^IMAGE_TAG=//p' .env)
set_tag() {
  if grep -q '^IMAGE_TAG=' .env; then sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$1/" .env
  else echo "IMAGE_TAG=$1" >> .env; fi
}

set_tag "$SHA"
docker compose pull
if ! docker compose up -d --wait --wait-timeout 120; then
  echo "deploy: $SHA did not become healthy" >&2
  if [ -n "$prev" ]; then
    echo "deploy: rolling back to $prev" >&2
    set_tag "$prev"
    docker compose up -d --wait --wait-timeout 120 || true
  fi
  exit 1
fi
echo "deploy: live on $IMAGE:$SHA"

# Keep the 3 newest images of this app on the VPS too (matches GHCR).
docker images "$IMAGE" --format '{{.Tag}}' | grep -vx latest | tail -n +4 \
  | xargs -r -I{} docker rmi "$IMAGE:{}" >/dev/null 2>&1 || true
docker compose ps
