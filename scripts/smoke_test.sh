#!/usr/bin/env bash
set -euo pipefail

# HDLS end-to-end smoke test (session auth + CSRF)
# Usage: bash scripts/smoke_test.sh

BASE_URL="${BASE_URL:-http://127.0.0.1:8000}"
ADMIN_USER="${ADMIN_USER:-admin}"
ADMIN_PASS="${ADMIN_PASS:-admin123}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

COOKIES="scripts/.cookies.txt"
rm -f "$COOKIES" && : > "$COOKIES"

say() { echo; echo "=== $*"; }
json_field() { # json_field <key>
  python - "$1" <<'PY'
import sys, json
key=sys.argv[1]
text=sys.stdin.read() or '{}'
try:
    obj=json.loads(text)
except Exception:
    print('');
    sys.exit(0)
val=obj.get(key)
print(val if val is not None else '')
PY
}
csrf_from_jar() {
  awk 'BEGIN{t=""} $0 !~ /^#/ && $6=="csrftoken" {t=$7} END{print t}' "$COOKIES"
}
ensure_csrf() {
  CSRF_TOKEN="$(csrf_from_jar)"
  if [ -z "$CSRF_TOKEN" ]; then
    curl -sS -b "$COOKIES" -c "$COOKIES" "$BASE_URL/api/accounts/me/" >/dev/null || true
    CSRF_TOKEN="$(csrf_from_jar)"
  fi
  if [ -z "$CSRF_TOKEN" ]; then
    echo "[ERR] No CSRF token in cookie jar" >&2; exit 1
  fi
}
POST() { # POST <path> <json>
  ensure_csrf
  curl -sS -b "$COOKIES" -c "$COOKIES" \
    -H "Content-Type: application/json" \
    -H "X-CSRFToken: $CSRF_TOKEN" \
    -d "$2" "$BASE_URL$1"
}
GET() { # GET <path>
  curl -sS -b "$COOKIES" -c "$COOKIES" "$BASE_URL$1"
}

say "Login as $ADMIN_USER"
curl -sS -i -c "$COOKIES" -H 'Content-Type: application/json' \
  -d '{"username":"'"$ADMIN_USER"'","password":"'"$ADMIN_PASS"'"}' \
  "$BASE_URL/api/accounts/login/" | sed -n '1,20p' || true

say "Me"
ME_JSON=$(GET "/api/accounts/me/")
echo "$ME_JSON" | sed 's/.*/  &/'
USER_ID=$(echo "$ME_JSON" | json_field id)
if [ -z "${USER_ID}" ]; then USER_ID=1; fi

ts=$(date +%Y%m%d%H%M%S)

say "Create category"
cat_body=$(cat <<EOF
{ "category_name": "抗生素-$ts", "category_code": "ANT-$ts" }
EOF
)
CAT_JSON=$(POST "/api/catalog/categories/" "$cat_body")
echo "$CAT_JSON" | sed 's/.*/  &/'
CAT_ID=$(echo "$CAT_JSON" | json_field id)

say "Create supplier"
sup_body=$(cat <<EOF
{ "supplier_name": "供方-$ts", "supplier_code": "SUP-$ts" }
EOF
)
SUP_JSON=$(POST "/api/inventory/suppliers/" "$sup_body")
echo "$SUP_JSON" | sed 's/.*/  &/'
SUP_ID=$(echo "$SUP_JSON" | json_field id)

say "Create drug"
drug_body=$(cat <<EOF
{
  "drug_name": "阿莫西林-$ts",
  "drug_code": "AMOX-$ts",
  "category": $CAT_ID,
  "unit": "盒",
  "is_prescription": true
}
EOF
)
DRUG_JSON=$(POST "/api/catalog/drugs/" "$drug_body")
echo "$DRUG_JSON" | sed 's/.*/  &/'
DRUG_ID=$(echo "$DRUG_JSON" | json_field id)

say "Inbound"
in_body=$(cat <<EOF
{
  "transaction_number": "IN-$ts",
  "drug": $DRUG_ID,
  "batch_number": "B$ts",
  "supplier": $SUP_ID,
  "quantity": 100,
  "unit_cost": "3.20",
  "total_cost": "320.00",
  "manufacturing_date": "2025-09-01",
  "expiry_date": "2027-09-01",
  "received_by": $USER_ID,
  "notes": "init stock"
}
EOF
)
IN_JSON=$(POST "/api/inventory/inbound/" "$in_body")
echo "$IN_JSON" | sed 's/.*/  &/'

say "Batches list"
GET "/api/inventory/batches/" | sed 's/.*/  &/' | head -n 50

say "Create patient & doctor"
pat_body=$(cat <<EOF
{ "patient_number": "P-$ts", "full_name": "张三" }
EOF
)
PAT_JSON=$(POST "/api/prescriptions/patients/" "$pat_body")
doc_body=$(cat <<EOF
{ "doctor_number": "D-$ts", "full_name": "李医生" }
EOF
)
DOC_JSON=$(POST "/api/prescriptions/doctors/" "$doc_body")
PAT_ID=$(echo "$PAT_JSON" | json_field id)
DOC_ID=$(echo "$DOC_JSON" | json_field id)

echo "  PAT_ID=$PAT_ID  DOC_ID=$DOC_ID"

say "Create prescription"
rx_body=$(cat <<EOF
{
  "prescription_number": "RX-$ts",
  "patient": $PAT_ID,
  "doctor": $DOC_ID,
  "diagnosis": "上呼吸道感染",
  "items": [ { "drug": $DRUG_ID, "quantity_prescribed": 10, "dosage_instructions": "BID" } ]
}
EOF
)
RX_JSON=$(POST "/api/prescriptions/prescriptions/" "$rx_body")
echo "$RX_JSON" | sed 's/.*/  &/'
RX_ID=$(echo "$RX_JSON" | json_field id)

say "Dispense (Pharmacist/Admin)"
DISP_JSON=$(POST "/api/prescriptions/prescriptions/$RX_ID/dispense/" "{}")
echo "$DISP_JSON" | sed 's/.*/  &/'

echo
say "Smoke test finished"
echo "CATEGORY=$CAT_ID SUPPLIER=$SUP_ID DRUG=$DRUG_ID RX=$RX_ID"
