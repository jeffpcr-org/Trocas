#!/bin/sh
# Creates the database used by the integration suite, alongside the development one. Runs only on
# first initialisation of an empty data directory.
#
# The database name never becomes part of a SQL string built by hand:
#   - the existence check passes it as a psql variable, interpolated by psql as a quoted literal;
#   - the creation passes it as an argument to `createdb`, which quotes the identifier itself.
# A name containing a quote therefore cannot turn into a second statement.
#
# Note the heredoc: psql only performs variable interpolation on input it lexes itself, which `-c`
# does not. Passing the query on the command line leaves `:'name'` unsubstituted and produces a
# syntax error.
set -eu

: "${POSTGRES_USER:?POSTGRES_USER is required}"
: "${POSTGRES_TEST_DB:?POSTGRES_TEST_DB is required}"

already_exists="$(
  psql --username "$POSTGRES_USER" --dbname postgres --tuples-only --no-align \
    --set=name="$POSTGRES_TEST_DB" <<'SQL'
SELECT 1 FROM pg_database WHERE datname = :'name'
SQL
)"

if [ -z "$already_exists" ]; then
  createdb --username "$POSTGRES_USER" --owner "$POSTGRES_USER" "$POSTGRES_TEST_DB"
  echo "created test database: $POSTGRES_TEST_DB"
else
  echo "test database already present: $POSTGRES_TEST_DB"
fi
