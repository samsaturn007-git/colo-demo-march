#!/bin/bash
# ─────────────────────────────────────────────────────────
# Export Supabase project details (timeout-safe version)
# Usage: bash scripts/export-supabase.sh
# ─────────────────────────────────────────────────────────

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$PROJECT_DIR/.env.local"

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: .env.local not found"
  exit 1
fi

SUPABASE_URL=$(grep '^NEXT_PUBLIC_SUPABASE_URL=' "$ENV_FILE" | cut -d'=' -f2-)
SERVICE_KEY=$(grep '^SUPABASE_SERVICE_ROLE_KEY=' "$ENV_FILE" | cut -d'=' -f2-)
ANON_KEY=$(grep '^NEXT_PUBLIC_SUPABASE_ANON_KEY=' "$ENV_FILE" | cut -d'=' -f2-)
PROJECT_REF=$(echo "$SUPABASE_URL" | sed 's|https://||' | sed 's|\.supabase\.co||')

API="$SUPABASE_URL"
OUT="$PROJECT_DIR/supabase-export"
rm -rf "$OUT"
mkdir -p "$OUT/tables" "$OUT/storage" "$OUT/policies"

# Wrapper: curl with 15s timeout + retry
safe_curl() {
  curl -s --connect-timeout 10 --max-time 15 --retry 2 --retry-delay 2 "$@" 2>/dev/null
}

echo "╔══════════════════════════════════════════════╗"
echo "║   Supabase Export (timeout-safe)             ║"
echo "║   Project: $PROJECT_REF              ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# ─── 1. Discover tables from OpenAPI spec ─────────────
echo "📋 Discovering tables..."

safe_curl "$API/rest/v1/" \
  -H "Authorization: Bearer $SERVICE_KEY" \
  -H "apikey: $SERVICE_KEY" \
  > "$OUT/openapi_spec.json"

TABLE_NAMES=$(python3 << 'PY'
import json, sys
try:
    with open("supabase-export/openapi_spec.json") as f:
        data = json.load(f)
    defs = data.get("definitions", {})
    for name in sorted(defs.keys()):
        print(name)
except Exception as e:
    print(f"ERROR: {e}", file=sys.stderr)
PY
)

if [ -z "$TABLE_NAMES" ]; then
  echo "  ⚠ Could not discover tables from OpenAPI spec."
  echo "  Trying known tables from codebase: projects, leads, landing_pages, profiles"
  TABLE_NAMES="projects leads landing_pages profiles"
fi

echo "  Found: $(echo $TABLE_NAMES | tr '\n' ', ')"
echo ""

# ─── 2. Export table schemas & data ───────────────────
echo "📄 Exporting table schemas & data..."

for TABLE in $TABLE_NAMES; do
  echo -n "  $TABLE ... "

  # Get column info from OpenAPI definitions
  python3 << PYEOF
import json
try:
    with open("supabase-export/openapi_spec.json") as f:
        spec = json.load(f)
    defn = spec.get("definitions", {}).get("$TABLE", {})
    props = defn.get("properties", {})
    required = defn.get("required", [])
    schema = []
    for col, info in props.items():
        schema.append({
            "column": col,
            "type": info.get("type", info.get("format", "unknown")),
            "format": info.get("format", ""),
            "description": info.get("description", ""),
            "required": col in required,
            "default": info.get("default", None),
            "maxLength": info.get("maxLength", None),
            "enum": info.get("enum", None),
        })
    with open("supabase-export/tables/${TABLE}_schema.json", "w") as f:
        json.dump(schema, f, indent=2)
except Exception as e:
    print(f"schema err: {e}")
PYEOF

  # Get row count
  HEADERS=$(safe_curl -D - -o /dev/null \
    "$API/rest/v1/$TABLE?limit=0" \
    -H "Authorization: Bearer $SERVICE_KEY" \
    -H "apikey: $SERVICE_KEY" \
    -H "Prefer: count=exact")

  ROW_COUNT=$(echo "$HEADERS" | grep -i 'content-range' | sed 's/.*\///' | tr -d '\r' || echo "?")

  # Get sample data (limit 50 to avoid timeout)
  safe_curl "$API/rest/v1/$TABLE?limit=50&order=created_at.desc.nullsfirst" \
    -H "Authorization: Bearer $SERVICE_KEY" \
    -H "apikey: $SERVICE_KEY" \
    > "$OUT/tables/${TABLE}_data.json"

  echo "rows: ${ROW_COUNT:-?}, schema + sample saved"
done

# ─── 3. RLS check ────────────────────────────────────
echo ""
echo "🔒 Checking RLS policies..."

for TABLE in $TABLE_NAMES; do
  SVC=$(safe_curl -D - -o /dev/null \
    "$API/rest/v1/$TABLE?limit=0" \
    -H "Authorization: Bearer $SERVICE_KEY" -H "apikey: $SERVICE_KEY" \
    -H "Prefer: count=exact" | grep -i 'content-range' | sed 's/.*\///' | tr -d '\r')

  ANON=$(safe_curl -D - -o /dev/null \
    "$API/rest/v1/$TABLE?limit=0" \
    -H "Authorization: Bearer $ANON_KEY" -H "apikey: $ANON_KEY" \
    -H "Prefer: count=exact" | grep -i 'content-range' | sed 's/.*\///' | tr -d '\r')

  if [ "${SVC:-0}" != "${ANON:-0}" ] 2>/dev/null; then
    STATUS="ENABLED (service=$SVC, anon=$ANON)"
  else
    STATUS="OPEN or DISABLED (both see $SVC rows)"
  fi
  echo "  $TABLE: $STATUS"
  echo "$TABLE: $STATUS" >> "$OUT/policies/rls_summary.txt"
done

# ─── 4. Storage buckets ──────────────────────────────
echo ""
echo "🪣 Exporting storage buckets..."

safe_curl "$API/storage/v1/bucket" \
  -H "Authorization: Bearer $SERVICE_KEY" \
  > "$OUT/storage_buckets.json"

BUCKET_NAMES=$(python3 -c "
import json
try:
    with open('supabase-export/storage_buckets.json') as f:
        for b in json.load(f):
            print(b['name'])
except: pass
" 2>/dev/null)

for BUCKET in $BUCKET_NAMES; do
  echo -n "  $BUCKET ... "

  safe_curl "$API/storage/v1/object/list/$BUCKET" \
    -H "Authorization: Bearer $SERVICE_KEY" \
    -H "Content-Type: application/json" \
    -d '{"limit": 500, "offset": 0, "prefix": ""}' \
    > "$OUT/storage/${BUCKET}_files.json"

  FCOUNT=$(python3 -c "
import json
try:
    with open('supabase-export/storage/${BUCKET}_files.json') as f:
        print(len(json.load(f)))
except: print('?')
" 2>/dev/null)
  echo "$FCOUNT files"
done

# ─── 5. Auth users ───────────────────────────────────
echo ""
echo "👤 Exporting auth users..."

safe_curl "$API/auth/v1/admin/users?page=1&per_page=100" \
  -H "Authorization: Bearer $SERVICE_KEY" \
  > "$OUT/auth_users.json"

USER_COUNT=$(python3 -c "
import json
try:
    with open('supabase-export/auth_users.json') as f:
        d = json.load(f)
    users = d.get('users', d) if isinstance(d, dict) else d
    print(len(users))
except: print('?')
" 2>/dev/null)
echo "  Users: $USER_COUNT"

# ─── 6. Summary report ───────────────────────────────
echo ""
echo "📝 Generating summary..."

python3 << 'PYEOF'
import json, os, glob

out = "supabase-export"
lines = []
lines.append("=" * 60)
lines.append("  SUPABASE PROJECT EXPORT SUMMARY")
lines.append("=" * 60)

# Tables
lines.append("\n## TABLES\n" + "-" * 40)
for f in sorted(glob.glob(f"{out}/tables/*_schema.json")):
    tname = os.path.basename(f).replace("_schema.json", "")
    try:
        with open(f) as fh:
            schema = json.load(fh)
        cols = [c["column"] for c in schema]
        types = {c["column"]: c["type"] for c in schema}

        data_file = f.replace("_schema.json", "_data.json")
        row_count = "?"
        if os.path.isfile(data_file):
            with open(data_file) as fh:
                rows = json.load(fh)
            row_count = len(rows) if isinstance(rows, list) else "?"

        lines.append(f"\n  {tname} ({row_count} rows)")
        for col in cols:
            lines.append(f"    - {col}: {types[col]}")
    except:
        lines.append(f"\n  {tname} (parse error)")

# Storage
lines.append("\n\n## STORAGE BUCKETS\n" + "-" * 40)
try:
    with open(f"{out}/storage_buckets.json") as f:
        buckets = json.load(f)
    for b in buckets:
        name = b.get("name", "?")
        public = b.get("public", False)
        lines.append(f"\n  {name} (public={public})")
        fpath = f"{out}/storage/{name}_files.json"
        if os.path.isfile(fpath):
            with open(fpath) as fh:
                files = json.load(fh)
            lines.append(f"    Files: {len(files)}")
            for fi in files[:10]:
                fname = fi.get("name", "?")
                lines.append(f"      - {fname}")
            if len(files) > 10:
                lines.append(f"      ... +{len(files)-10} more")
except:
    lines.append("  (could not parse)")

# RLS
lines.append("\n\n## RLS POLICIES\n" + "-" * 40)
rls = f"{out}/policies/rls_summary.txt"
if os.path.isfile(rls):
    with open(rls) as f:
        for l in f:
            lines.append(f"  {l.rstrip()}")

# Auth
lines.append("\n\n## AUTH USERS\n" + "-" * 40)
try:
    with open(f"{out}/auth_users.json") as f:
        d = json.load(f)
    users = d.get("users", d) if isinstance(d, dict) else d
    if isinstance(users, list):
        lines.append(f"  Total: {len(users)}")
        for u in users[:20]:
            email = u.get("email", "?")
            provider = u.get("app_metadata", {}).get("provider", "?")
            created = (u.get("created_at") or "?")[:10]
            lines.append(f"    {email} ({provider}, {created})")
except:
    lines.append("  (could not parse)")

lines.append("\n" + "=" * 60)
text = "\n".join(lines)
print(text)
with open(f"{out}/SUMMARY.txt", "w") as f:
    f.write(text)
PYEOF

echo ""
echo "✅ Done! All files in: $OUT/"
echo ""
ls -la "$OUT/"
