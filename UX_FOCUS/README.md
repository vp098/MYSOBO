# UX focus

What is wrong, what breaks, and what to change in MYSOBO, sorted by priority.
Written 3 Dec 2026 from a walk-through on a throwaway database copy (Explore,
resident, owner and admin dashboards, the `/sobo` website) and from reading the code.

Priority order (from the brief): critical functionality and security → payment
and business workflows → navigation and usability → design and typography →
performance → minor visual refinements.

| File | What's in it |
|---|---|
| [CRITICAL_ISSUES.md](CRITICAL_ISSUES.md) | Security and data-loss risks |
| [BROKEN_FUNCTIONALITIES.md](BROKEN_FUNCTIONALITIES.md) | Features that fail today |
| [UI_UX_IMPROVEMENTS.md](UI_UX_IMPROVEMENTS.md) | Confusing or inconsistent screens |
| [MOBILE_EXPERIENCE.md](MOBILE_EXPERIENCE.md) | Phone-specific issues |
| [NAVIGATION_IMPROVEMENTS.md](NAVIGATION_IMPROVEMENTS.md) | Menus, tab bars, account menu |
| [PERFORMANCE_ISSUES.md](PERFORMANCE_ISSUES.md) | Speed |
| [DESIGN_SYSTEM_IMPROVEMENTS.md](DESIGN_SYSTEM_IMPROVEMENTS.md) | Type, statuses, components |
| [PRIORITY_IMPLEMENTATION_PLAN.md](PRIORITY_IMPLEMENTATION_PLAN.md) | Everything in order, with status |

Status words: **Done** (on `feat/platform-upgrade` or already merged), **Open**, **Needs decision**, **Needs your setup** (a setting only the owner can change).
