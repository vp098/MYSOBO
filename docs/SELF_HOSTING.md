# Running MySobo on your own server

This guide is for the day Vercel is down, too expensive, or you simply want the
site on a machine you control. It lists every setting the app needs and walks
through a complete setup on one Linux server (Ubuntu 24.04 used as the example).

## 1. What depends on what

MySobo is made of separate pieces. Only two of them live on Vercel.

| Piece | Today | If Vercel goes down |
|---|---|---|
| Website and app (React, `frontend/`) | Vercel project for the frontend | **Down.** Rebuild with `npm run build` and serve `frontend/dist` from your server |
| API (Django, `backend/`) | Vercel project `mysobo-u467` | **Down.** Run it with gunicorn on your server |
| Daily billing job | Vercel Cron calls `/api/cron/billing/` at 00:30 UTC | **Stops.** Use a cron line on your server (step 6) |
| Database (Postgres) | Supabase | Still up: nothing to move |
| Photos, logos, invoice PDFs | Supabase Storage | Still up: nothing to move |
| Live notifications | Supabase Realtime | Still up |
| Google sign-in | Google Cloud | Still up; add your new domain (step 7) |
| Payments | Razorpay | Still up; change the webhook URL (step 7) |
| Backups | GitHub Actions (`.github/workflows/backups.yml`) | Still up |

So a Vercel outage needs only the **frontend and the API** moved. Your data is
not on Vercel.

## 2. Where to keep the real values

The repository is **public**. Real keys and passwords must never be committed.

- `backend/.env.example` lists **every** backend variable, with what it does and
  where to get it. `frontend/.env.example` does the same for the frontend
  (which needs nothing by default).
- Keep the **real values** in a password manager (Bitwarden, 1Password, or
  similar) as one secure note called "MySobo production env", in the same order
  as `backend/.env.example`. Update it whenever you change a value in Vercel.
- To copy the current values out of Vercel while it works, use the Vercel
  dashboard (Project → Settings → Environment Variables), or the Vercel CLI:
  `vercel env pull backend.env --environment=production` from a folder linked to
  the backend project. That file holds secrets: paste it into the password
  manager, then delete it. Never move it into the repository folder.
- `.gitignore` already ignores `.env` and `.env.*` (except `.env.example`), so a
  `backend/.env` on your server cannot be committed by accident.

The values you need on a new server are exactly the Vercel ones, except:

| Variable | Change it to |
|---|---|
| `DJANGO_ALLOWED_HOSTS` | Your domain, e.g. `mysobo.in,www.mysobo.in` |
| `FRONTEND_URL` | `https://mysobo.in` |
| `DATABASE_URL` | Supabase's **session** connection (port 5432), because the server stays on; set `DB_SESSION_POOLER=true` |
| `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | `https://mysobo.in` (harmless with the same-origin setup below, needed if the API gets its own domain) |

## 3. Server preparation

A small server is enough to start (2 vCPU, 2–4 GB RAM). Point your domain's DNS
`A` record at the server's IP.

```bash
sudo apt update
sudo apt install -y python3 python3-venv git nginx certbot python3-certbot-nginx
# Node 22 for building the frontend (or build on your laptop and copy frontend/dist)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo adduser --system --group --home /srv/mysobo mysobo
sudo -u mysobo git clone https://github.com/vp098/MYSOBO.git /srv/mysobo/app
```

CI uses Python 3.13 and Node 22 (`.github/workflows/ci.yml`). Django 6 needs Python 3.12 or newer; Ubuntu 24.04's `python3` is 3.12.

## 4. Backend (Django + gunicorn)

```bash
cd /srv/mysobo/app/backend
sudo -u mysobo python3 -m venv .venv
sudo -u mysobo .venv/bin/pip install -r requirements.txt
sudo -u mysobo cp .env.example .env
sudo -u mysobo nano .env          # paste the real values from the password manager
sudo chmod 600 .env
sudo -u mysobo .venv/bin/python manage.py check --deploy
sudo -u mysobo .venv/bin/python manage.py collectstatic --noinput
sudo -u mysobo .venv/bin/python manage.py migrate   # safe: only applies what is missing
```

`migrate` against the live Supabase database only applies migrations it has not
seen. Look at `python manage.py showmigrations` first if you are unsure.

Run it as a service, `/etc/systemd/system/mysobo-api.service`:

```ini
[Unit]
Description=MySobo API (gunicorn)
After=network.target

[Service]
User=mysobo
Group=mysobo
WorkingDirectory=/srv/mysobo/app/backend
ExecStart=/srv/mysobo/app/backend/.venv/bin/gunicorn mysobo.wsgi:application \
  --bind 127.0.0.1:8000 --workers 3 --timeout 60 --access-logfile -
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now mysobo-api
curl -s -H 'Host: mysobo.in' http://127.0.0.1:8000/api/health/   # answers with the API's health
```

The settings read `.env` by themselves (`load_dotenv` in `mysobo/settings.py`),
so the service needs no `Environment=` lines.

## 5. Frontend (static files) and nginx

```bash
cd /srv/mysobo/app/frontend
sudo -u mysobo npm ci
sudo -u mysobo npm run build      # produces frontend/dist
```

`/etc/nginx/sites-available/mysobo` (this copies what `frontend/vercel.json`
does: `/api` to Django, every other path to the React app, `/` to `/sobo`, and
the same security headers):

```nginx
server {
    server_name mysobo.in www.mysobo.in;
    root /srv/mysobo/app/frontend/dist;
    client_max_body_size 15m;

    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options DENY always;
    add_header Permissions-Policy 'camera=(), microphone=(), geolocation=(self), payment=(self "https://api.razorpay.com")' always;

    location = / { return 302 /sobo; }

    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
    location /static/ { proxy_pass http://127.0.0.1:8000; }

    location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
    location = /sw.js { add_header Cache-Control "no-cache"; add_header Service-Worker-Allowed "/"; }
    location = /manifest.webmanifest { default_type application/manifest+json; add_header Cache-Control "no-cache"; }

    location / { try_files $uri /index.html; }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/mysobo /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d mysobo.in -d www.mysobo.in   # free HTTPS, renews itself
```

`X-Forwarded-Proto` matters: Django trusts it (`SECURE_PROXY_SSL_HEADER`) to know
the request came over HTTPS. Without it production redirects in a loop.

## 6. The daily job

Vercel Cron no longer runs, so add one line with `sudo crontab -u mysobo -e`:

```cron
30 0 * * * curl -fsS -H "Authorization: Bearer $(grep ^CRON_SECRET= /srv/mysobo/app/backend/.env | cut -d= -f2-)" https://mysobo.in/api/cron/billing/ > /dev/null
```

It does the same work as on Vercel: creates renewal bills, marks overdue bills,
ends expired plans, and removes old notifications. (`python manage.py run_billing`
does the billing part only, without the notification clean-up.)

## 7. Outside services to update

1. **Google Cloud Console** → Credentials → your OAuth Web client → add
   `https://mysobo.in` to *Authorised JavaScript origins*. Without it, Google
   sign-in fails on the new domain.
2. **Razorpay Dashboard** → Webhooks → change the URL to
   `https://mysobo.in/api/payments/razorpay/webhook/` (same secret).
3. **Supabase** → nothing to change. If you restricted database access by IP
   (Network restrictions), add the server's IP.

## 8. Updating the site later

```bash
cd /srv/mysobo/app && sudo -u mysobo git pull
cd backend && sudo -u mysobo .venv/bin/pip install -r requirements.txt \
  && sudo -u mysobo .venv/bin/python manage.py migrate \
  && sudo -u mysobo .venv/bin/python manage.py collectstatic --noinput \
  && sudo systemctl restart mysobo-api
cd ../frontend && sudo -u mysobo npm ci && sudo -u mysobo npm run build
```

Unlike Vercel, this does run migrations, so read what a new migration changes
before pulling it onto production.

## 9. If Supabase goes down too

- **Database:** create any Postgres 17 (on the same server or another provider)
  and restore the latest encrypted backup as `docs/BACKUPS.md` explains. Then
  point `DATABASE_URL` at it (`DB_SSL_REQUIRED=false` if it is on the same
  machine) and restart the service.
- **Photos and files:** the weekly backup holds them. Production stores files
  only in Supabase Storage (`mysobo/settings.py`: uploads are switched off when
  Storage is not configured and `DJANGO_DEBUG` is false). Running from a local
  folder or another S3 service in production would need a small code change in
  the storage settings, so plan that before you need it.
- **Live notifications** fall back by themselves to the bell's 30-second check
  when `SUPABASE_ANON_KEY` / `SUPABASE_JWT_SECRET` are empty.

## 10. Quick checklist

- [ ] Real values saved in the password manager, matching `backend/.env.example`
- [ ] `manage.py check --deploy` passes on the server
- [ ] `https://mysobo.in/api/health/` answers and reports no storage problem
- [ ] Google sign-in works on the new domain
- [ ] A Razorpay webhook test from the dashboard returns 200
- [ ] The cron line works: run the `curl` by hand once; it answers with counts (`created`, `overdue`, …)
- [ ] DNS points at the server and HTTPS is valid
