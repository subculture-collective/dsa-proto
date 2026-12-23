#!/usr/bin/env sh
# Publishes every us.dsaslate.temp.* schema from the registry account, one record per schema.
# Safe to run again: each record is replaced by the current file.
set -eu

pds_url="${PDS_PUBLIC_URL:-https://pds-staging.dsaslate.com}"
secret_dir="${1:-deploy/staging/secrets}"
lexicon_dir="${LEXICON_DIR:-backend/lexicons/us/dsaslate/temp}"
collection=com.atproto.lexicon.schema
work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT
umask 077

did="$(cat "$secret_dir/registry-root.did")"
jq -n --arg identifier "$did" --rawfile password "$secret_dir/registry-account-password" \
  '{identifier: $identifier, password: ($password | rtrimstr("\n"))}' > "$work_dir/session-request"
curl -fsS -X POST -H 'content-type: application/json' --data-binary "@$work_dir/session-request" \
  "$pds_url/xrpc/com.atproto.server.createSession" \
  | jq -er '"header = \"authorization: Bearer \(.accessJwt)\""' > "$work_dir/auth"

count=0
for file in "$lexicon_dir"/*.json; do
  nsid="$(jq -er '.id' "$file")"
  jq --arg repo "$did" --arg collection "$collection" \
    '{repo: $repo, collection: $collection, rkey: .id, validate: false, record: (. + {"$type": $collection})}' \
    "$file" > "$work_dir/record"
  curl -fsS -K "$work_dir/auth" -X POST -H 'content-type: application/json' --data-binary "@$work_dir/record" \
    "$pds_url/xrpc/com.atproto.repo.putRecord" | jq -e '.uri and .cid' >/dev/null || { echo "could not publish $nsid" >&2; exit 1; }
  count=$((count + 1))
done
echo "published $count schemas from $did"
