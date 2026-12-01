"""Turn a Postgres URL into PG* environment variables for pg_dump/psql.

Supabase passwords may contain characters such as "@" or "/" that are not
URL-encoded in DATABASE_URL. Splitting on the *last* "@" keeps them intact.
The Supabase transaction pooler port (6543) is switched to session mode
(5432), which pg_dump needs. Supabase's direct host (db.<ref>.supabase.co)
only has an IPv6 address, which GitHub's runners cannot reach, so it is
switched to the IPv4 session pooler (SUPABASE_POOLER_HOST) with the pooler's
user name (postgres.<ref>). Prints KEY=value lines (for $GITHUB_ENV).
"""
import os
import re
import sys
from urllib.parse import unquote

url = sys.argv[1].strip().strip('"').strip("'")
scheme, sep, rest = url.partition("://")
if not sep or not scheme.startswith("postgres"):
    sys.exit("BACKUP_DATABASE_URL must start with postgres:// or postgresql://")
credentials, at, location = rest.rpartition("@")
if not at:
    sys.exit("BACKUP_DATABASE_URL has no user:password@ part")
user, _, password = credentials.partition(":")
hostport, _, tail = location.partition("/")
database = tail.split("?", 1)[0] or "postgres"
host, _, port = hostport.partition(":")
port = "5432" if port in ("", "6543") else port
user = unquote(user)
direct = re.fullmatch(r"db\.([a-z0-9]+)\.supabase\.co", host)
pooler = os.environ.get("SUPABASE_POOLER_HOST", "").strip()
if direct and pooler:
    host, port = pooler, "5432"
    if "." not in user:
        user = f"{user}.{direct.group(1)}"
for key, value in (("PGHOST", host), ("PGPORT", port), ("PGUSER", user),
                   ("PGPASSWORD", unquote(password)), ("PGDATABASE", unquote(database)), ("PGSSLMODE", "require")):
    print(f"{key}={value}")
