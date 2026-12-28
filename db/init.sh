#!/bin/bash
# PostgreSQL runs this once, when the database volume is still empty.
set -e

createdb -U "$POSTGRES_USER" ashon_test

for database in "$POSTGRES_DB" ashon_test; do
  for file in /sql/migrations/*.sql /sql/seeds/*.sql; do
    echo "Running $file on $database"
    psql -U "$POSTGRES_USER" -d "$database" -q -v ON_ERROR_STOP=1 --single-transaction -f "$file"
  done
done
