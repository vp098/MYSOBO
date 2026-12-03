# Performance issues

1. **Main bundle over 500 kB** (`index-*.js`, about 159 kB gzipped). Dashboards and the website are already
   lazy-loaded routes. **Status:** Open (split the shared Explore code further).
2. **Supabase client** is loaded only after sign-in, as its own file (about 62 kB gzipped). **Status:** Done.
3. **Manrope** loads only on the website, never in the app. **Status:** Done.
4. **Notification checks** every 30 s per open tab; Realtime makes them instant and the check stays as a fallback.
   **Status:** Done.
5. **Unused npm packages** (9) removed. **Status:** Done (PR #37).
6. **Photo uploads** shrink images in the browser before sending. **Status:** Done.
7. **Caching rules:** payment, plan, invoice and permission data are always re-read from the server after a change;
   public images are cached by the CDN with random file names. **Status:** OK.
