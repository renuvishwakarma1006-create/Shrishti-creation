#!/bin/bash
# Run as root; uses the postgres OS user and a throwaway cluster on a private socket.
BIN=/usr/lib/postgresql/16/bin; B=/var/tmp/pgm004; D=$B/data; S=$B/sock; PORT=55434
HERE=$(cd "$(dirname "$0")" && pwd)
if grep -q '[\\~*]' "$HERE/../20261214_004_quotations_notifications_payments.sql" "$HERE/../20261214_004_quotations_notifications_payments_rollback.sql"; then echo "FAIL forbidden character in live SQL"; else echo "PASS no backslash, tilde or star in live SQL"; fi
rm -rf $B; mkdir -p $S; chown -R postgres $B
su postgres -c "$BIN/initdb -D $D -A trust >/dev/null && $BIN/pg_ctl -D $D -o '-p $PORT -k $S -c listen_addresses=' -w -l $B/log start >/dev/null"
cd "$HERE"
su postgres -c "$BIN/psql -h $S -p $PORT -X -q -d postgres -f m004_test.sql" > $B/out.txt 2>&1
grep -E "PASS|FAIL" $B/out.txt | sed 's/^psql:[^ ]* NOTICE:  *//; s/^NOTICE:  *//'
grep -E "ERROR|FATAL" $B/out.txt | head
echo "--- PASS: $(grep -c 'PASS' $B/out.txt) FAIL: $(grep -c 'FAIL' $B/out.txt)"
su postgres -c "$BIN/pg_ctl -D $D -m immediate stop >/dev/null"
