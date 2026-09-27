#!/usr/bin/env bash
# Starts a throwaway Supabase stack (project "byfpv-loadtest", API :55421,
# DB :55422) next to the regular local one, applies the repo migrations,
# seeds the demo catalog (supabase/seed.sql) and clones it into a synthetic
# catalog: by default 1000 components and 3 offers each (3000 offers).
#
#   scripts/load-test/setup-disposable-db.sh <workdir> [components] [offers_per_component]
#
# Never touches the regular local database. Tear down with:
#   npx supabase stop --workdir <workdir> --no-backup
set -euo pipefail

workdir=${1:?usage: setup-disposable-db.sh <workdir> [components] [offers_per_component]}
components=${2:-1000}
offers_per_component=${3:-3}
repo=$(cd "$(dirname "$0")/../.." && pwd)
db_url=postgresql://postgres:postgres@127.0.0.1:55422/postgres

mkdir -p "$workdir/supabase"
rm -rf "$workdir/supabase/migrations"
cp -r "$repo/supabase/migrations" "$workdir/supabase/"
# Data-only fix written against the production rows: it inserts an event for
# a publication that does not exist in an empty database, so it cannot be
# replayed from scratch. It carries no schema change.
rm "$workdir/supabase/migrations/20260901140000_fix_catalog_duplicate_and_titles.sql"
cp "$repo/supabase/seed.sql" "$workdir/supabase/seed.sql"

cat > "$workdir/supabase/config.toml" <<'EOF'
project_id = "byfpv-loadtest"

[api]
port = 55421
schemas = ["public", "graphql_public"]
extra_search_path = ["public", "extensions"]
# Same cap as Supabase's default: the point is to exercise pagination.
max_rows = 1000

[db]
port = 55422
shadow_port = 55420
major_version = 17

[db.pooler]
enabled = false

[db.seed]
enabled = true
sql_paths = ["./seed.sql"]

[realtime]
enabled = false

[studio]
enabled = false

[inbucket]
enabled = false

[storage]
enabled = true

[auth]
enabled = true

[edge_runtime]
enabled = false

[analytics]
enabled = false
EOF

(cd "$workdir" && npx --prefix "$repo" supabase start)

psql "$db_url" -v ON_ERROR_STOP=1 \
  -v components="$components" \
  -v offers_per_component="$offers_per_component" \
  -f "$repo/scripts/load-test/populate.sql"

publishable_key=$(cd "$workdir" && npx --prefix "$repo" supabase status -o env | sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p')
cat > "$workdir/loadtest.env" <<EOF
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55421
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$publishable_key
DATABASE_URL=$db_url
EOF

echo "Disposable catalog ready. Build and start the app against it with:"
echo "  set -a; . $workdir/loadtest.env; set +a; npx next build --webpack && npx next start -p 3124"
echo "then: scripts/load-test/measure.sh <label>"
