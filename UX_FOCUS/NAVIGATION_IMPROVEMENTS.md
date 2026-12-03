# Navigation improvements

1. **Website header** (`/sobo`): one link, MyBusiness. Signed out: Log in and "List your business".
   Signed in: Dashboard, Settings, Log out. **Status:** Done.
2. **App top bar:** account menu with Dashboard, Settings, Log out. **Status:** Done (PR #37).
3. **Owner mobile bar:** Home, Listing, Add, Offers, More. **Status:** Done.
4. **Settings location per role:** admins have a Settings section; owners and residents keep settings on
   Profile; the Settings links go straight there (`settingsPathFor`). **Status:** Done.
5. **Refresh keeps the place:** every dashboard section has its own URL, so a refresh stays on the same
   screen; the session cookie keeps people signed in. **Status:** Done.
6. **Upgrade path:** Plans → choose plan → checkout opens directly. **Status:** Done.
