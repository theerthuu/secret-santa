# 🎄 Secret Santa

A private, photo-based Secret Santa for a group of friends. Everyone picks their name, spins a wheel of friends' photos and discovers who they're buying for. Nobody else can see it.

Stack: Next.js 14 (App Router) · React · Tailwind · Framer Motion · canvas-confetti · Supabase (Postgres + Storage) · Vercel.

## How the assignment works

When the first friend presses Continue, the server generates **one** random derangement of all participants (a shuffle where nobody maps to themselves) and stores it in `assignments`. It is generated exactly once, even if several friends arrive at the same moment. The wheel just *reveals* a person's predetermined recipient, so nothing is re-randomised per spin. The last person to draw always has a valid recipient, any draw order works, and refreshing or spinning from two devices always returns the same result.

The wheel shows everyone except the person spinning, all styled identically, whether or not they've already been assigned to someone else.

## Setup (about 10 minutes)

### 1. Supabase
1. Create a free project at <https://supabase.com>.
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql` and run it. This creates the tables (with constraints that make duplicate givers, duplicate recipients and self-assignment impossible), turns on Row Level Security with no public policies, and creates the public `photos` storage bucket.
3. Under **Project Settings → API** copy the **Project URL** and the **service_role** key.

### 2. Local run
```bash
npm install
cp .env.example .env.local     # then fill in the 4 values
npm run dev                    # http://localhost:3000
```

`.env.local`:
| Variable | Meaning |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key. Server only; never expose it |
| `ADMIN_PASSWORD` | Password for `/admin` |
| `SESSION_SECRET` | Random string, e.g. `openssl rand -hex 32` |

### 3. Set up your event (as the organiser)
1. Open your site and press the **person icon (top right)**. Enter your `ADMIN_PASSWORD`. This opens the organiser dashboard. (You can also go straight to `/admin`.)
2. The event is created for you with six placeholder friends. Rename them, add or remove people, and set the event name.
3. Upload the **group photo** and each friend's **photo**. A crop editor opens so you can position, zoom and rotate each one.
4. (Recommended) **Generate access codes** and send each friend their own code privately. Without codes, anyone can pick any name.
5. Share your site link with everyone. **There is no Start button.** The draw is created automatically the moment the first friend presses Continue, and the friends list locks at that point, so finish steps 2 to 4 first.
6. To see who is buying for whom, sign in as organiser and press **Show results** (hidden until you ask for it). The same dashboard shows progress, e.g. "4 out of 6 participants have completed their draw."

The sun/moon button (top right) switches between dark and light mode.

### 4. Push to GitHub and deploy on Vercel
```bash
git init
git add .
git commit -m "Secret Santa app"
git branch -M main
git remote add origin https://github.com/YOUR-USER/secret-santa.git
git push -u origin main
```
`.env.local` is git-ignored, so your secrets are not pushed.

1. Go to <https://vercel.com/new> and import the GitHub repo (framework: Next.js is detected automatically).
2. Under **Environment Variables** add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD` and `SESSION_SECRET` (same values as `.env.local`).
3. Click **Deploy**. Your link looks like `https://secret-santa-xxxx.vercel.app`.
4. Open your live link, press the person icon, sign in, set up names and photos, generate codes, then send everyone the main link (and their code).

Sound: the wheel makes a whoosh, ticks as each photo passes the pointer, then chimes when it lands, with a jingle on the reveal. There's a mute button under the wheel. Browsers only allow sound after a tap, so it starts when someone presses Spin.

## Privacy and security notes

- All database access happens server-side with the service-role key. RLS is enabled with **no** policies, so the public anon key cannot read anything.
- The browser never receives the assignment table. `/api/me` and `/api/spin` return only the signed-in participant's own recipient.
- Sessions are signed, HTTP-only cookies. Access codes are stored as salted scrypt hashes. Friends only ever receive their own recipient. The organiser can view everyone's result from the dashboard after signing in and pressing Show results; that data is only returned to a signed-in organiser.
- Without access codes there's no way to stop a friend from choosing someone else's name, because the app can't tell people apart. Use codes for a trustworthy draw.
- "Finish & Hide Result" marks the draw complete, ends the session and clears the result from the screen. If someone refreshes *after* spinning but *before* finishing, they see their own reveal again (so they never lose it); once finished, it can't be viewed again.
- Resetting the event (organiser) deletes all assignments and progress, and unlocks the friends list.

## Tests

```bash
npm test
```
Runs 5,000 random assignments each for 2, 3, 6, 10 and 20 participants and checks: nobody draws themselves, no duplicate recipients, everyone gives and receives exactly once, any draw order works, and fewer than 2 participants is rejected.

## Project layout

```
app/page.tsx              homepage → wheel → reveal → completion flow
app/admin/page.tsx        organiser dashboard
app/api/*                 event, identify, me, spin, complete, admin, admin/upload
components/               Wheel, Reveal, Completion, ParticipantSelect, Avatar, Snow, Lights
lib/derangement.ts        assignment algorithm
lib/auth.ts               signed cookies, access-code hashing
lib/supabase.ts           server-side DB client
supabase/schema.sql       tables, constraints, RLS, storage bucket
```

## Easy future upgrades

Background music (sound effects already live in `lib/sound.ts`), wishlists and budget (extra columns on `participants` / `events`), multiple events (the schema already supports it; `getCurrentEvent()` in `lib/supabase.ts` is the single place that picks the event), countdown, personal messages.
