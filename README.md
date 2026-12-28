# Save Wise

A mobile-friendly weekly savings **record tracker** built with HTML, CSS, JavaScript and Supabase.

## Included files
- `index.html` — app screens
- `styles.css` — responsive mobile-first design
- `app.js` — OTP login, PIN gate, and transaction handling
- `supabase-schema.sql` — tables, row-level security, and secure PIN RPC functions

## Set up Supabase
1. Open your Supabase project.
2. Go to **SQL Editor**.
3. Open `supabase-schema.sql`, copy all its contents, paste into SQL Editor, and run it.
4. In **Authentication > Providers**, enable **Phone** and configure an SMS provider. Supabase phone OTP will not send messages until this is configured.
5. Open **Project Settings > API** (or API Keys) and copy the **Project URL** and the **publishable key** (or legacy anon key). Do not use the `service_role` or secret key.
6. Open Save Wise in a browser. Enter the project URL and publishable/anon key in the one-time setup screen.
7. Sign in with your phone number in international format, such as `+2348012345678`.
8. Enter the SMS OTP, then create your private 6-digit PIN.

## Put it on GitHub
1. Create a repository named `savewise`.
2. Upload all four files (and this README) to the repository root.
3. To publish a free web link, open repository **Settings > Pages**, select **Deploy from a branch**, choose `main` and `/ (root)`, then Save. Wait for GitHub Pages to provide the site URL.

## Security notes
- The browser uses only the Supabase publishable/anon key. Never place a service-role/secret key in frontend files.
- Transaction rows are protected by Row Level Security and tied to the signed-in user.
- PINs are hashed server-side with bcrypt; failed PIN attempts are rate-limited with a 15-minute lock after five failures.
- Resetting a PIN signs out and requires a fresh phone OTP.
- This is a tracking app only. It records deposits and withdrawals but does not store, hold, move, or transfer actual money.
- A 6-digit PIN is an extra app lock, not a replacement for phone OTP or device security. Protect your phone and account.
