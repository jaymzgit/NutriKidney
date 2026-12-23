#!/usr/bin/env bash
# Deploy the backend image to a Hugging Face Docker Space.
#
#   hf auth login                                   # once, write token
#   deploy/huggingface/push.sh <hf-user>/nutrikidney-api
#
# Stages only what the image needs (Dockerfile, backend/, the .tflite and
# the Space card), then uploads it. The Space rebuilds on every upload.
# Secrets are NOT uploaded — set them in the Space's Settings → Secrets.
set -euo pipefail

SPACE=${1:?usage: push.sh <hf-user>/<space-name>}
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
HF=${HF:-hf}
command -v "$HF" >/dev/null || HF="uvx --from huggingface_hub hf"

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

cp "$ROOT/Dockerfile" "$ROOT/.dockerignore" "$STAGE/"
cp "$ROOT/deploy/huggingface/README.md" "$STAGE/README.md"
mkdir -p "$STAGE/assets/models"
cp "$ROOT/assets/models/food_detect.tflite" "$STAGE/assets/models/"
rsync -a \
  --exclude venv --exclude __pycache__ --exclude tests --exclude knowledge \
  --exclude '.env*' --exclude 'eval/results' \
  "$ROOT/backend/" "$STAGE/backend/"

$HF repos create "$SPACE" --repo-type space --space-sdk docker --public --exist-ok
$HF upload "$SPACE" "$STAGE" . --repo-type space \
  --commit-message "deploy $(git -C "$ROOT" rev-parse --short HEAD)"

echo "Space: https://huggingface.co/spaces/$SPACE"
echo "API:   https://${SPACE/\//-}.hf.space/health   (lowercase; first build ~5 min)"
