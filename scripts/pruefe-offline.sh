#!/bin/bash
# Called inside a fresh Linux network namespace; the server and browser live
# in the same isolated namespace. Argument: extracted browser package root.
set -euo pipefail
repo_dir="$(cd "$(dirname "$0")/.." && pwd)"
cd "$1"
ip link set lo up
ip -brief address
test "$(ip -o link show | wc -l)" -eq 1
test -z "$(ip route show)"
test -z "$(ip -6 route show default)"
python3 - <<'PY'
import errno, socket
for family, address in [(socket.AF_INET, ('192.0.2.1',443)),(socket.AF_INET6,('2001:db8::1',443))]:
    with socket.socket(family,socket.SOCK_STREAM) as s:
        assert s.connect_ex(address) == errno.ENETUNREACH
print("IPv4 und IPv6 ohne externe Route.")
PY
python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
node "$repo_dir/tests/offline/run.mjs"
