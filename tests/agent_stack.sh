#!/bin/bash
# A private copy of the member database and login server, for tests/agent_login_test.ts. Nothing in it touches the live project.
# Needs PostgreSQL's programs (PG), Supabase's auth server built from github.com/supabase/auth (AUTH, with its source in AUTH_SRC) and PostgREST (REST).
# Usage, as root: PG=/usr/lib/postgresql/16/bin AUTH=/tmp/auth AUTH_SRC=/tmp/gotrue REST=/tmp/postgrest bash tests/agent_stack.sh
set -e
HERE=$(cd "$(dirname "$0")/.." && pwd); W=/tmp/toto-stack; D=$W/pg; mkdir -p $W
for p in auth rest; do [ -f $W/$p.pid ] && kill "$(cat $W/$p.pid)" 2>/dev/null || true; done
[ -d $D ] && su postgres -c "$PG/pg_ctl -D $D -m immediate stop" >/dev/null 2>&1 || true
rm -rf $D; install -d -o postgres $D
su postgres -c "$PG/initdb -D $D -A trust -U postgres >/dev/null; $PG/pg_ctl -D $D -o '-p 5498 -k /tmp' -l /tmp/toto-pg.log -w start >/dev/null"
SQL="psql -h /tmp -p 5498 -U postgres -v ON_ERROR_STOP=1 -q"
$SQL <<'S'
create role anon; create role authenticated; create role service_role bypassrls;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login superuser; create schema auth authorization supabase_auth_admin; alter role supabase_auth_admin set search_path = 'auth';
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;      -- as Supabase does
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
S
[ -f $W/key.json ] || node -e "
const k = require('crypto').generateKeyPairSync('ec', {namedCurve: 'P-256'}), w = require('fs').writeFileSync, a = {kid: 'test', alg: 'ES256', use: 'sig'};
w('$W/key.json', JSON.stringify([{...k.privateKey.export({format: 'jwk'}), ...a, key_ops: ['sign', 'verify']}])); w('$W/jwks.json', JSON.stringify({keys: [{...k.publicKey.export({format: 'jwk'}), ...a}]}))"
export GOTRUE_API_HOST=127.0.0.1 PORT=9998 API_EXTERNAL_URL=http://localhost:8800/auth/v1 GOTRUE_DB_DRIVER=postgres GOTRUE_DB_NAMESPACE=auth GOTRUE_LOG_LEVEL=warn \
  DATABASE_URL="postgres://supabase_auth_admin@127.0.0.1:5498/postgres?sslmode=disable" GOTRUE_SITE_URL=http://localhost:8800 GOTRUE_URI_ALLOW_LIST='http://localhost:8800/**' \
  GOTRUE_JWT_SECRET=only-for-this-local-test-copy-0000 GOTRUE_JWT_KEYS="$(cat $W/key.json)" GOTRUE_JWT_ISSUER=http://localhost:8800/auth/v1 GOTRUE_JWT_AUD=authenticated \
  GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true GOTRUE_RATE_LIMIT_HEADER= \
  GOTRUE_OAUTH_SERVER_ENABLED=true GOTRUE_OAUTH_SERVER_AUTHORIZATION_PATH=/allow.html GOTRUE_OAUTH_SERVER_ALLOW_DYNAMIC_REGISTRATION=true
cd "$AUTH_SRC"; "$AUTH" migrate >$W/migrate.log 2>&1 || { tail -5 $W/migrate.log; exit 1; }
$SQL -c 'grant execute on all functions in schema auth to anon, authenticated, service_role'
for f in "$HERE"/supabase/migrations/*.sql; do case $f in *update_timer*) ;; *) $SQL -f "$f" >/dev/null 2>&1 || { echo "FAILED $f"; $SQL -f "$f"; exit 1; } ;; esac; done
setsid nohup "$AUTH" serve >$W/auth.log 2>&1 </dev/null & echo $! >$W/auth.pid
printf 'db-uri = "postgres://authenticator@127.0.0.1:5498/postgres"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "@%s/jwks.json"\nserver-port = 3301\n' $W >$W/rest.conf
setsid nohup "$REST" $W/rest.conf >$W/rest.log 2>&1 </dev/null & echo $! >$W/rest.pid
for i in $(seq 20); do curl -sf localhost:9998/health >/dev/null && curl -sf -XPOST -H 'Content-Type: application/json' -d '{"p_game":"toto"}' localhost:3301/rpc/top_past >/dev/null && echo "The copy is ready." && exit 0; sleep .5; done
tail -3 $W/*.log; exit 1
