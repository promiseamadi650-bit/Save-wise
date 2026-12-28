# Save Wise — starter project

A mobile-friendly weekly savings **tracker**. It records entries users add; it does not hold, receive, or transfer real money.

## Files
- `index.html` — app layout
- `styles.css` — mobile-friendly styling
- `app.js` — Supabase phone OTP and transaction UI
- `supabase-schema.sql` — database table and row-level security policies

## Setup
1. In Supabase, open **Authentication → Providers → Phone** and enable phone sign-in.
2. Configure an SMS provider in Supabase. Phone OTP will not work until this is configured.
3. Open **SQL Editor** in Supabase, paste `supabase-schema.sql`, and run it.
4. Open `index.html` in a browser. Enter your Supabase project URL and the **publishable** key (or legacy anon key).
5. For hosting, import this GitHub repository into Vercel and deploy it as a static site.

## Security notes
- Never put a Supabase `service_role` key or any secret key in browser code or GitHub.
- The publishable key is designed to be public; database Row Level Security is what protects each user's rows.
- This starter currently includes phone OTP and per-user transaction access. It does **not** yet implement the requested 6-digit PIN, secure PIN recovery, biometric unlock, admin dashboard, or production-grade rate limiting. Do not describe those features as complete until they are implemented and tested.
- Do not use this starter to collect or store actual customer funds or bank credentials.
