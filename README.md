# Bulk Board 💪

Log your weight, see everyone on one chart, and fight for the weekly crown.

- Accounts (username + password, hashed with bcrypt, login cookie signed with a JWT)
- One weigh-in per day (logging the same day again overwrites it; ✕ deletes)
- Shared chart: every user's line in their own color, toggle **Gain since start** / **Body weight**
- 👑 **Biggest jump this week** + weekly leaderboard (kg) + all-time leaderboard (% of start weight, fair across body sizes)
- **Profiles:** picture, nickname (emoji ok), motto, chart color, goal weight with a progress bar
- Public profile page per user at `/u/<username>` with stats, goal progress and their own chart
- Settings at `/settings`: height, change password, delete account
- **Weekly points:** weeks run Sunday→Saturday. The top 3 gainers of each finished week get +3 / +2 / +1 points. There's a points board, a Hall of Fame of weekly winners, and a trophy cabinet on each profile
- **All-time rank badges** next to every name: gold with a shine for #1, silver, bronze, purple for top 5
- **Cartoon figures:** a two-tone figure for each person, shaped by their height and weight (BMI widens shoulders, arms, legs and waist). It's customizable in Settings → Your figure: two colors, pose, hair or hat, face and a held item. Everyone stands to scale in **The Lineup** on the main page, the weekly leader wears a crown, and each profile has a slider that morphs the figure from day 1 to now to the goal weight
- **Workouts:** anyone can post a workout (name, description, date and time, optional place). Everyone answers **Going 💪 / Maybe 🤔 / Can't 😴**, and tapping your answer again clears it. Each workout has its own page with the squad's figures and who answered what, the next workout shows on the main page, and the host can delete it
- **Chart:** smooth gradient lines, everyone's avatar riding the tip of their line, a 1W / 1M / 3M / All range, tap a name to hide or show it, and a goal line on profiles
- Tables are created and upgraded automatically on first run, so there's no migration step

Stack: Next.js 16 (App Router, server actions) · Postgres via `postgres` · Recharts.

---

## Deploy for free (Vercel + Neon), ~10 minutes

### 1. Put the code on GitHub
Create a new repo and push this folder to it.

### 2. Create the database (Neon, free)
1. Sign up at **neon.com** (no credit card).
2. Create a project and pick the region closest to you (e.g. Frankfurt).
3. Click **Connect**, choose the **pooled** connection string, and copy it.
   It looks like `postgresql://...-pooler...neon.tech/neondb?sslmode=require`

### 3. Deploy the site (Vercel, free Hobby plan)
1. Sign up at **vercel.com** with your GitHub account.
2. **Add New → Project** and import your repo.
3. Under **Environment Variables** add:
   - `DATABASE_URL`: the Neon string from step 2
   - `AUTH_SECRET`: any long random string (run `openssl rand -base64 32`, or mash the keyboard for 40+ chars)
4. Click **Deploy**. You get a URL like `bulk-board.vercel.app`. Share it with friends.

Every `git push` redeploys automatically.

> Tip: in Vercel → Project → Settings → Functions, set the region to match your Neon region so pages load faster.

---

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in DATABASE_URL and AUTH_SECRET
npm run dev                  # http://localhost:3000
```

## How "biggest jump this week" works
For each user: latest weigh-in minus the most recent weigh-in from at least 7 days before it.
New users with under a week of data are compared to their first weigh-in.
Users who haven't logged in 14 days drop off the weekly board.
See `lib/stats.ts` to tweak it.

## Files
```
app/page.tsx            dashboard: crown, log form, chart, leaderboards, history
app/login/page.tsx      log in / create account
app/settings/page.tsx   edit profile, picture, password, delete account
app/u/[username]/       public profile page
app/avatar/[id]/        serves profile pictures (stored in Postgres, ~10-30 KB each)
app/actions.ts          server actions: register, login, logout, logWeight, deleteWeighIn
lib/db.ts               Postgres client + auto-create tables
lib/auth.ts             session cookie (JWT)
lib/stats.ts            per-user stats and leaderboard math
components/WeightChart  multi-user line chart
```

## Profile pictures
Pictures are cropped to a square and shrunk to 256×256 in the browser before upload,
then stored right in Postgres. No extra storage service is needed, and even 100 users
use only a few MB of the free 1 GB.

## Weekly points
Calculated live from the weigh-ins in `lib/stats.ts`, so past weeks count too. Nothing extra is stored.
- Week gain = last weigh-in of the week − the last weigh-in in the 7 days before it
  (or the first weigh-in of the week if there isn't one)
- Change the reward with `PODIUM_POINTS` (default `[3, 2, 1]`)
- Weeks use Israel time by default. Set the env var `BOARD_TIMEZONE` (e.g. `Europe/London`) to change it

## Look & feel
- **Visual identity, "Shaker bottle":** pale shaker-blue page, indigo ink outlines, sticker-yellow buttons. Fonts are Bagel Fat One (display) and Rubik (text, with Hebrew support), self-hosted through @fontsource, so there are no external font requests.
- **Rule:** anything you can press has a solid ink shadow and sinks into it when pressed.
- **Responsive feedback:**
  - Buttons show a spinner and an "-ing" label while working, and a check when done.
  - Logging a weight is optimistic: it appears on the chart and in your history instantly, and is taken back if the server refuses.
  - Deleting a weigh-in or a workout is instant, with an Undo toast. Workouts are soft-deleted (`deleted_at`), so Undo restores replies too.
  - Every page has a content-shaped loading skeleton (`loading.tsx`), and tabs show a pending dot.
- **Phones:** a bottom tab bar (Board / Workouts / Me).
- **Reduced motion is respected:** movement stops, but loading still shows as a slow fade.

## Guilds
- **Guilds tab:** found a guild, or browse all guilds and join them. Joining is **open** (anyone, instantly), **approval needed** (the leader or officers accept requests) or **invite only**. Each person can be in one guild at a time.
- **Roles:** the leader can promote officers, demote, remove members, hand over leadership, edit the guild and disband it. Officers can accept requests, invite people, remove members and edit the guild. If the leader leaves, the longest-serving officer (or member) takes over, and an empty guild disbands itself.
- **Guild profile:** name, [TAG], motto, about, and a **flag**. The flag is either designed (8 patterns, two colors, an emoji or 2-letter emblem) or an uploaded photo (cropped to 3:2 in the browser). Flags **wave** (CSS strips, transform only) next to every member's name across the app.
- **Competition:**
  - The leaderboard ranks guilds by the average all-time % gain per member, so small guilds can win.
  - A weekly guild race uses the average kg gained per member; the top 3 get 3/2/1 guild points each week.
  - Also: a best-guild-this-week banner, a guild race chart, a guild hall of fame and earned badges (Champions, weekly wins, Heavyweights, All in, Goal getters, Big crew, Fresh).
- Guild stats use current membership, so members bring their history with them.

## Creations (draw your own items, poses and animations)
- **Draw your own items:** in Settings → Your figure, every drawn category (Hair / hat, On your head, Face, Holding, Tail, Top, Bottom, plus a free **Sticker**) has a **＋ Make your own** chip. It opens a drawing editor right on your figure.
  - Tools: Body and Ink pens, three sizes, bubble stamps, an eraser, mirror mode, undo/redo and clear.
  - Drawings are stored as strokes relative to the head, hand, chest, hips or feet, so they follow any pose and fit any body. "Body" and "Ink" recolor to whoever wears them.
  - Stickers can be attached to the head, chest, back, hips, either hand or either foot, in front of or behind the body.
- **Poses:** a real skeleton (`lib/rig.ts`). Drag the head, chest, elbows, hands, knees and feet; hands and feet use 2-bone IK, and bent legs squat the body onto the ground. The 4 presets are poses on the same skeleton.
- **Animations:** 2–5 poses that loop with eased in-betweens, at a slow, normal or fast speed. They play everywhere at about 24 fps, only while visible. People with reduced motion turned on see the first frame.
- **Sharing:**
  - Everything appears on your profile under **Creations**. Others can **Use** a creation (add it to their closet), **Wear** it or **Hide** it. The customizer shows Presets, then Mine, then From friends.
  - Edits update for everyone using a creation. Deletes are soft: people already wearing it keep it.
  - Limit: 150 creations per person.
