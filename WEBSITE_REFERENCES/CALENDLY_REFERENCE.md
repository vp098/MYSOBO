# Calendly reference (sign-up and log-in)

**URL:** https://calendly.com/signup (read 3 Dec 2026)

| Aspect | What the live page uses |
|---|---|
| Fonts (computed styles) | **Calendly Sans** (their own face) for the heading, 36px weight 500; **Geist** for text, labels, inputs and buttons, 16px |
| Layout | Two columns on desktop: the form card on the left, a quiet "what you get" list on the right; one column on phones |
| Header | Logo; "Talk to sales" and "Log In" on the right |
| Form | h1-sized title ("Create a free account"), one reassurance line ("No credit card required…"), email field 48px tall with 16px corners, "Continue with email", an "or" divider, "Continue with Google", "Continue with Microsoft" |
| Switch | "Already have an account? Log In" under the form |
| Errors | Inline under the field |

## What MYSOBO takes (in `frontend/src/auth.tsx`, `passwordReset.tsx`)

- Split layout: form left, three verified-perk lines right; single column on phones.
- One title, one short line, then the sign-in options; Google first, email under an "or" divider.
- Tabs for Sign up / Log in, a role choice (Resident / Business owner) on sign-up.
- Inline field errors with `aria-describedby`, a show/hide password button, "Forgot password?" on log-in.
- MySobo colours (Leaf Green actions, ink on white), the app's own fonts (Hanken Grotesk, Hind Vadodara), 8px corners (AGENTS.md), never Calendly's blue.
