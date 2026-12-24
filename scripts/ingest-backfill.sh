#!/usr/bin/env bash
# Put chosen July 2026 re-transcriptions into this pipeline run.
#
# Usage: ingest-backfill.sh "<YouTube video ids, separated by spaces or commas>"
#
# Reads the backfill clone on the self-hosted runner (never writes to it) and
# replaces those raw transcripts in artifacts/, after the R2 restore. The rest
# of the run rebuilds what depends on them and uploads the result. The version
# being replaced is kept in R2 under transcripts-aai-previous/ first.
# Fails before copying anything if any id is malformed, missing or incomplete.
set -euo pipefail

SRC=${BACKFILL_DIR:-/home/dew/rcsd-backfill/rcsd.info/artifacts/transcripts-aai}
DEST=artifacts/transcripts-aai
BUCKET=${BACKFILL_BUCKET:-r2:rcsd-meetings}

IFS=$' ,\t\n' read -r -d '' -a ids <<< "${1:-}" || true
[ "${#ids[@]}" -gt 0 ] || { echo "::error::No video ids given"; exit 1; }

for id in "${ids[@]}"; do
  [[ "$id" =~ ^[A-Za-z0-9_-]{11}$ ]] || { echo "::error::Not a YouTube video id: $id"; exit 1; }
  [ -r "$SRC/$id.json" ] || { echo "::error::No readable backfill transcript for $id in $SRC"; exit 1; }
  node -e '
    const t = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    if (t.status !== "completed" || !t.utterances?.length) process.exit(1);
  ' -- "$SRC/$id.json" || { echo "::error::Backfill transcript for $id is not complete"; exit 1; }
done

mkdir -p "$DEST"
for id in "${ids[@]}"; do
  if [ -e "$DEST/$id.json" ]; then
    if cmp -s -- "$SRC/$id.json" "$DEST/$id.json"; then
      echo "$id: already published"
      continue
    fi
    # --ignore-existing keeps the oldest saved version if an id is ingested twice.
    rclone copyto "$DEST/$id.json" "$BUCKET/transcripts-aai-previous/$id.json" \
      --ignore-existing --s3-no-check-bucket
  fi
  cp -- "$SRC/$id.json" "$DEST/$id.json"
  echo "$id: replaced with the July 2026 re-transcription"
done
