# Five in a Row — Team Battle

Real-time, team-based Gomoku (5-in-a-row) built with Next.js 14 (App Router, TypeScript), Prisma + Supabase Postgres, NextAuth, and Pusher for live sync.

## 1. Install

```bash
npm install
```

## 2. Environment variables

Copy `.env.example` to `.env` and fill in:

### Supabase (Database)
1. In your Supabase project: **Project Settings → Database → Connection string**.
2. Copy the **Transaction pooler** string (port 6543) into `DATABASE_URL`, and the **direct** string (port 5432) into `DIRECT_URL`. Both use the same password (your DB password, not your Supabase login).
3. Push the schema:
   ```bash
   npx prisma db push
   ```

### NextAuth
- `NEXTAUTH_SECRET`: run `openssl rand -base64 32`
- `NEXTAUTH_URL`: `http://localhost:3000` locally, your real domain in production

### Google OAuth
1. [Google Cloud Console](https://console.cloud.google.com/) → new project → **APIs & Services → OAuth consent screen** (External, fill basic info).
2. **Credentials → Create Credentials → OAuth client ID → Web application**.
3. Authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://yourdomain.com/api/auth/callback/google`
4. Copy Client ID/Secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.

### Facebook OAuth
1. [Facebook Developers](https://developers.facebook.com/) → Create App → "Consumer" type.
2. Add the **Facebook Login** product.
3. Valid OAuth Redirect URIs:
   - `http://localhost:3000/api/auth/callback/facebook`
   - `https://yourdomain.com/api/auth/callback/facebook`
4. Copy App ID/Secret into `FACEBOOK_CLIENT_ID` / `FACEBOOK_CLIENT_SECRET`.

### Pusher
1. [pusher.com](https://pusher.com/) → Create a **Channels** app.
2. Copy App ID, Key, Secret, Cluster into the matching `PUSHER_*` vars.

### App URL
`NEXT_PUBLIC_APP_URL` — same as `NEXTAUTH_URL`.

## 3. Run locally

```bash
npm run dev
```

## 4. Deploy to Vercel

1. Push this repo to GitHub.
2. [vercel.com/new](https://vercel.com/new) → import the repo.
3. Add all the env vars from your `.env` in the Vercel project settings (Environment Variables).
4. Update `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` to your production URL, and add the production redirect URIs to Google/Facebook as shown above.
5. Deploy. Vercel runs `prisma generate` automatically via the `postinstall` script.
6. After the first deploy, run `npx prisma db push` once (locally, pointed at prod env vars, or via a one-off Vercel deployment hook) to make sure the schema is applied.

## What's implemented

- Google, Facebook, and email+password login (NextAuth, JWT sessions — session persists in the browser via cookie)
- Registration: email + password + confirm password (OTP verification is a placeholder for later)
- Home page with room cards (public rooms + your rooms), create-room flow with all rule config
- Rooms: public/private visibility, strict-placement rule, clear-board consensus (both-teams or either-team, changeable mid-game), undo (one per team, consensus-gated, toggleable), configurable board size (10–100 per side), per-move time limit (none/10s/30s/60s, auto-skips the turn when it expires)
- Real-time board sync via Pusher (moves, clears, undos, resizes, team changes, timeouts)
- Team system: any number of members per X/O team, anyone on a team can play for it, join/swap with a "never leave a team empty" guard
- Resize mid-game blocked (with a clear error) if it would cut off existing marks
- Friends: add by nickname, accept/decline requests, "Play" button auto-creates a private room with both of you seated
- Profile: nickname + avatar URL editing
- Scoring: win/draw/loss points tracked on the user
- Confetti + a little chime on game win
- Dynamic per-room OG image + metadata for social sharing previews
- Responsive layout (phone/tablet/desktop)

## Known simplifications (flagged, not hidden)

- Avatar upload is a paste-a-URL field, not a file uploader — wiring up Vercel Blob or Supabase Storage for real uploads is a small follow-up.
- Email OTP verification isn't implemented yet — accounts are usable immediately after registering, as you asked for.
- Room creator activate/deactivate/delete controls exist; there isn't yet a full "manage all my rooms" admin view beyond the home page list.
- Leaderboard page isn't built yet, though the score data is already tracked per user.
