# MYSOBO backups

Supabase's free plan has no backups you can restore yourself, so GitHub Actions makes them
(`.github/workflows/backups.yml`):

| What | When | Kept for | File |
|---|---|---|---|
| Database (all app tables, security rules, search extensions) | Every day, 02:00 India time | 30 days | `mysobo-db-<date>.dump.gpg` |
| Photo storage (photos, logos, covers, avatars, invoice PDFs, support attachments) | Every Sunday, 02:30 India time | 35 days | `mysobo-storage-<date>.tar.gz.gpg` |

- Every file is **encrypted** (AES-256) with your `BACKUP_PASSPHRASE` before it leaves GitHub's runner. Without the passphrase nobody can read it, including people who can see this repository.
- Every database backup is **test-restored** into a temporary database before it is saved; the run fails (and GitHub emails you) if the restore does not work.
- Logs show only counts and sizes, never personal data or connection details.

> **Keep `BACKUP_PASSPHRASE` safe (password manager).** If it is lost, the backups cannot be opened.

---

## One-time setup (GitHub → repository → Settings → Secrets and variables → Actions → New repository secret)

| Secret name | Value |
|---|---|
| `BACKUP_PASSPHRASE` | A new long password you make up (at least 16 characters). Save it in your password manager. |
| `BACKUP_DATABASE_URL` | Copy `DATABASE_URL` from Vercel → project **mysobo-u467** → Settings → Environment Variables. Paste it exactly as it is. |
| `SUPABASE_URL` | Copy from the same Vercel project |
| `SUPABASE_STORAGE_BUCKET` | Copy from the same Vercel project |
| `SUPABASE_STORAGE_REGION` | Copy from the same Vercel project |
| `SUPABASE_S3_ACCESS_KEY_ID` | Copy from the same Vercel project |
| `SUPABASE_S3_SECRET_ACCESS_KEY` | Copy from the same Vercel project |

Then run it once by hand: **Actions → Backups → Run workflow**. Both jobs should finish green.

**Note:** GitHub pauses scheduled workflows in a public repository after 60 days with no commits. If that happens GitHub emails you; open **Actions → Backups** and click **Enable workflow**.

---

## Download a backup

1. GitHub → **Actions** → **Backups** → open a successful run.
2. Under **Artifacts**, download `mysobo-db-…` (and/or `mysobo-storage-…`). It downloads as a `.zip`; unzip it.

## Decrypt

Needs `gpg` (Windows: install **Gpg4win**, or use Git Bash, which includes it).

```bash
gpg --decrypt --output mysobo-db.dump mysobo-db-2026-12-01_2030.dump.gpg
gpg --decrypt --output storage.tar.gz mysobo-storage-2026-12-07_2100.tar.gz.gpg
tar -xzf storage.tar.gz        # creates the storage/ folder
```

It asks for `BACKUP_PASSPHRASE`.

## Restore the database

**Safest:** restore into a **new, empty** Supabase project, check it, then point Vercel's `DATABASE_URL` to it.
Use `pg_restore` version 17 or newer (Windows: PostgreSQL installer, "Command Line Tools").

```bash
# Connection details of the TARGET database (Supabase → Connect → Session pooler, port 5432)
export PGHOST=... PGPORT=5432 PGUSER=... PGPASSWORD=... PGDATABASE=postgres PGSSLMODE=require

psql -c "DROP SCHEMA public CASCADE"     # only on the new/empty target!
pg_restore --no-owner --no-privileges --exit-on-error -d postgres mysobo-db.dump
psql -c "select count(*) from directory_business"   # check the data is there
```

To restore over the existing production database instead, first take a fresh backup (run the workflow), and only then run the commands above against it. This **replaces all current data** with the backup's.

## Restore photos

Upload the `storage/` folder's contents back to the Supabase bucket, keeping the same paths
(`business-photos/…`, `business-logos/…`, `invoices/…`, …). With the AWS CLI and the Supabase S3 keys:

```bash
aws configure set default.s3.addressing_style path
aws s3 sync storage "s3://<bucket>" --endpoint-url "https://<project-ref>.storage.supabase.co/storage/v1/s3" --region <region>
```

## Practise once

Do one full restore into a new free Supabase project after setup, so you know the steps work before you ever need them.
