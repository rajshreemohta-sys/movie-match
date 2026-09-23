# Movie Matchmaker

Two people, one swipe deck, zero arguing. Set your mood, swipe together, and the moment you both
like the same title it's a match — with exactly where to watch it in India tonight.

## How it works

1. Partner A opens the app, sets mood/language/rating/era preferences, and gets a QR code + link.
2. Partner B scans it (or opens the link) and fills the same form independently.
3. Once both submit, Gemini reads both profiles (including the free-text mood) and writes a
   search brief; the app pulls 30 titles from TMDB that match, enriched with real IMDb ratings
   and India streaming links via RapidAPI.
4. Both partners swipe the same 30 titles, shuffled differently for each of them. The instant
   both of you like the same title, it's a match — shown to both screens at once.
5. No match after the full deck? Gemini reads what you both leaned toward and generates a second
   round of 30 new titles. Still no match after round two? You get the top 5 by combined
   right-swipe score to decide together.
6. The full session — preferences, swipes, the match, and an optional post-watch rating — is
   saved to Supabase, so future sessions from the same device get smarter recommendations.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create a Supabase project

- Create a project at [supabase.com](https://supabase.com).
- In the SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql) to create all tables,
  row-level security policies, and Realtime publications.
- Copy the Project URL, `anon` public key, and `service_role` secret key from
  Project Settings → API.

### 3. Get API keys

| Service | What you need | Where |
|---|---|---|
| TMDB | API Read Access Token (v4 auth) | [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) |
| RapidAPI | Subscribe to the **Streaming Availability** API (movie-of-the-night) | [rapidapi.com](https://rapidapi.com/movie-of-the-night-movie-of-the-night-default/api/streaming-availability) — free tier works for testing |
| Google Gemini | API key | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |

### 4. Configure environment variables

Copy `.env.example` to `.env.local` and fill in all five values (already done for you if you're
reading this in the generated project — just edit `.env.local`). Never commit `.env.local`; it's
already gitignored.

### 5. Run it

```bash
npm run dev
```

Open `http://localhost:3000`. To test the two-phone flow locally, open the app on your phone via
your machine's LAN IP (e.g. `http://192.168.1.x:3000`) instead of `localhost`, since a QR code
pointing at `localhost` will only resolve on the same machine.

## Architecture notes

- **State machine, not sockets**: session state lives in Postgres; both clients subscribe to
  Supabase Realtime on the `sessions`/`participants` tables and refetch on any change. This keeps
  the two phones in lockstep (waiting screens, instant match reveal, round transitions) without a
  custom WebSocket server.
- **Session ID as capability token**: there's no login. The session UUID in the URL/QR is the
  shared secret — anyone with it can read state and join as Partner B. All writes go through
  server API routes using the Supabase service role key, so RLS only needs to allow public reads.
- **Instant match, Tinder-style**: a match fires the moment both partners have swiped right on the
  same title, even mid-deck — the app doesn't wait for both decks to finish.
- **Title cache**: enriched title data (real IMDb rating + India streaming links, from RapidAPI)
  is cached in `title_cache` for 12 hours and shared across *all* couples' sessions, since RapidAPI
  usage is the most metered of the four integrations. This also means popular titles get cheaper
  and faster to serve over time.
- **Returning couples**: Partner A's browser persists a `coupleId` in `localStorage` and reuses it
  for every new session from that device, linking sessions together. Recommendations for round 1
  are biased using past matches this couple rated 3★ or higher. There's no real auth — "returning"
  means "same Partner A device" — which is a deliberate scope cut for a no-login app.

## Known limitations / things to harden before shipping wider

- No auth: session links are unguessable but not access-controlled beyond that.
- The couple-history model only carries over from Partner A's browser/device, not both partners'.
- TMDB's `vote_average` is used as a fallback rating when RapidAPI doesn't return an IMDb rating
  for a title (e.g. it's not tracked on any streaming service yet).
