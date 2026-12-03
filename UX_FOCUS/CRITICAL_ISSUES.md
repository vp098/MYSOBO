# Critical issues (security and data)

1. **Google sign-in can show "Access blocked".** Production allows Google only
   (`/api/auth/config/` → `password_login: false`), so a Google problem locks everyone out.
   The usual causes are the OAuth consent screen still in *Testing*, or the site's
   origin missing from the client's *Authorized JavaScript origins*.
   **Status:** Needs your setup (Google Cloud Console; steps in PROJECT_DOCUMENTATION/AUTHENTICATION_AND_PERMISSIONS.md).
   As a fallback, email + password sign-in and password reset now exist and can be turned on with
   `ALLOW_PASSWORD_LOGIN=true` plus the `EMAIL_*` settings.
2. **No way to recover a password.** Anyone using email + password had no reset.
   **Status:** Done (emailed one-time link, 1 hour, never reveals whether an account exists).
3. **A database dump is tracked in git** (`backend/mysobo_backup.dump`). It holds real data and
   the repository is public. **Status:** Needs decision (delete from the repo and rewrite history; rotate the database password).
4. **Migrations are not applied by the deploy.** A merged migration that is not run breaks pages.
   **Status:** Needs decision; release checklist added to DEPLOYMENT_AND_ENVIRONMENT_CONFIGURATION.md.
5. **Card data and OTPs.** Checked: MySobo never sees them; Razorpay's window collects them. **Status:** OK.
