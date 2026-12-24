# Secret Santa

A small Secret Santa app for one friend group, dressed as a snow globe. The organizer sets up the event and runs the draw. Each person gets a private link, sets a 4-digit PIN the first time they open it, holds to shake the globe and sees who they're buying for and that person's wishlist. Clues to the party spot turn up over the following days, and the spot itself is revealed on the day.

Nobody sees the full list of pairs, not even the organizer. Peeking is possible but shows up: if someone opens your link before you do, you'll find it already claimed.

## How it works

- **Organizer page**: lives at `/<ADMIN_KEY>/manage`. A wrong key gets the same 404 as any other made-up URL. Before the draw you set the event name, budget, date, participants and "can't draw each other" pairs.
- **The draw**: one single loop (A → B → C → … → A). Nobody draws themselves and exclusions apply both ways. If the exclusions make that impossible, you get a message saying why.
- **Links**: each person gets `/p/<random token>`. The first visit sets a PIN, and later visits on any device ask for it. The organizer page shows who has opened their link and lets you reset a forgotten PIN. Every reset is counted on that page.
- **Clues to the party**: from the organizer page, open *Edit clues*. Set the place, a map link, when the spot is revealed, and a few dated clues. Each clue turns up for everyone on its date, and the place only reaches anyone's phone once its reveal time has passed. Friends can seal one guess each; the guesses open with the spot. You can also list things to bring, shown as a checklist on the day.
- **Changing the group after the draw**: cancel the draw, edit the list and draw again. Old links stop working. Wishlists are kept. You can edit the name, budget and date at any time.

## Deploy on Vercel

1. **Import the repo.** In Vercel, go to *Add New… → Project* and import this GitHub repository. Vercel deploys the repository's default branch to production.
2. **Add the database.** In the project, open the *Storage* tab, choose *Upstash* (Redis) and create a free database. Connect it to the project for all environments. Vercel adds the connection settings for you.
3. **Set the admin key.** Under *Settings → Environment Variables*, add `ADMIN_KEY` with a long random value. For example, run this and paste the output:

   ```bash
   openssl rand -hex 16
   ```

   Clue dates and the reveal time follow Dubai time. To use another time zone, also add `EVENT_TIME_ZONE`, for example `Europe/London`.
4. **Redeploy** so the new variables take effect (*Deployments → … → Redeploy*).
5. **Open** `https://<your-project>.vercel.app/<ADMIN_KEY>/manage` and bookmark it. That's the organizer page.

Send friends links from your **production** domain (`<your-project>.vercel.app`). By default, Vercel puts preview deployment URLs behind a Vercel login.

## Run locally

```bash
npm install
```

```bash
ADMIN_KEY=local-test-key npm run dev
```

Then open http://localhost:3000/local-test-key/manage. Without Redis settings, `npm run dev` uses an in-memory store that empties on every restart. To use a real database locally, copy the `KV_REST_API_URL` and `KV_REST_API_TOKEN` values from Vercel into `.env.local`.

## Tests

```bash
npm test
```

The tests cover the draw (single loop, exclusions, impossible cases), the claim, PIN, reset and redraw rules, and the clue dates, spot reveal and sealed guesses.

## Stack

Next.js (App Router) on Vercel, with Upstash Redis for storage. Code layout:

- `lib/draw.ts`: the draw algorithm
- `lib/santa.ts`: event, links, PINs, wishlists, clues and guesses
- `lib/clock.ts`: the event's local date and time
- `components/`: the snow globe, the screen layout and the bottom action bar
- `lib/sound.ts`: the sound effects and the on/off setting (the tune's credits are in `public/sounds/LICENSE.txt`)
- `lib/kv.ts`: the Redis and in-memory stores
- `app/[key]/manage`: the organizer page
- `app/[key]/manage/clues`: the clue editor
- `app/p/[token]`: the participant pages (PIN, reveal, wishlist, `clues`, `tonight`)
- `proxy.ts`: the admin-key check that returns a 404 for wrong keys
