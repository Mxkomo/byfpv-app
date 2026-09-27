#!/usr/bin/env bash
# Measures the catalog pages of an app running on :3124 against the
# disposable database from setup-disposable-db.sh:
#   scripts/load-test/measure.sh <label>   -> prints a table, writes <label>.tsv
#
# Columns: HTML bytes and gzip size, median time of 3 warm requests,
# PostgREST requests seen by the disposable gateway for one render, "€" in
# the server HTML, and best-offer objects shipped to the client
# ("targetType" keys in the RSC payload — prices rendered client-side).
set -euo pipefail

label=${1:?usage: measure.sh <label>}
base=${BASE:-http://127.0.0.1:3124}
db_url=postgresql://postgres:postgres@127.0.0.1:55422/postgres
gateway=supabase_kong_byfpv-loadtest
out="$label.tsv"
page_file=$(mktemp)
trap 'rm -f "$page_file"' EXIT

motor=$(psql "$db_url" -Atc "select c.slug from public.components c join public.component_categories cc on cc.id = c.category_id where cc.slug = 'motor' and c.catalog_status = 'active' order by c.slug desc limit 1")
pages="/ /components /builder /en/builder /builder/select/motor /builder/catalog /builder/result /builder/compare /builder/saved /builder/components/motor/$motor"

rest_count() { docker logs "$gateway" 2>&1 | grep -c "/rest/v1/" || true; }

printf "page\tstatus\tbytes\tgzip\tmedian_s\trest_requests\teuro_marks\toffer_objects\n" > "$out"
for path in $pages; do
  curl -s -o /dev/null "$base$path"
  before=$(rest_count)
  status=$(curl -s -o "$page_file" -w "%{http_code}" "$base$path")
  sleep 0.3
  after=$(rest_count)
  median=$(for _ in 1 2 3; do curl -s -o /dev/null -w "%{time_total}\n" "$base$path"; done | sort -n | sed -n 2p)
  printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n" \
    "$path" "$status" "$(wc -c < "$page_file")" "$(gzip -c "$page_file" | wc -c)" \
    "$median" "$((after - before))" \
    "$(grep -o '€' "$page_file" | wc -l)" "$(grep -o 'targetType' "$page_file" | wc -l)" >> "$out"
done

column -t -s $'\t' "$out"
