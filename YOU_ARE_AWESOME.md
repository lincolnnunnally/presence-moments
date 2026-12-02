# You Are Awesome tokens

Physical coins and trinkets find people. Presence is the door. Laser remembers the work.

This is **not** a new app and **not** a scavenger hunt. A token is an invitation that finds someone: look up, notice the good, maybe sit at a table. The win is off the screen.

## Who owns what

| Concern | Home |
|---|---|
| Public QR, encouragement, share what you noticed, table RSVP, next step into Spark / Kindred / Neighborly / ChurchConnect | **Presence** (`presence.unitedundergod.org/t/{code}`) |
| The same run, opened on Spark of Hope when the run's QR is set to it | **Spark of Hope** (`spark-of-hope.com/t/{code}`), reading and writing through Presence's API |
| Phrase library, restaurant schedule, dates on coins, what is overdone, engraving jobs, staff tasks, florist samples, shop pages, prices | **Laser Engraving** admin → **Tokens** and **Drops** |
| Shared identity | LPL `person` / GoTrue — one login |
| First pilot | Vidalia, Georgia |

Lincoln does not bounce to Presence to manage laser products. Presence only receives the scan.

Do not build a third "Moments" product. Presence already is the moments app for people gathering. Laser Engrave already is the moments catalog for physical pieces.

## Coin kinds

- **Notice** — look up, right where you are.
- **Place** — go notice a real public spot (fountain, mural, dusk sky).
- **Table** — a dated meal at a real restaurant. Honest headcount. People pay for their own food.

One QR per wave (same design on every coin in the batch). Unique-per-coin engraving is later if staff can bear it.

## The run page (`/t/{code}`)

A **run** is one `presence_coin_batches` row: print 100 of the same coin, one QR, and every finder lands on the same page. Top to bottom:

1. **The coin, mirrored.** A photo of the real coin (`front_image_url`, `back_image_url`, from Laser storage) so a finder knows at a glance they are in the right place. If there is no photo, a drawn picture is used instead (`design`: flower, cross, heart, sun, leaf, none). Then the front text, and the back (`verse_text` + `verse_ref`, or `back_text`). In Laser's page editor, each side can use a photo already taken of a token product, an uploaded photo or design screenshot, or the drawn picture. Photos load at `?w=640`, which Laser now turns upright.
2. **A little more about this message** (`story`, blank lines split paragraphs). Hidden when empty.
3. **Encouragement wall.** Anyone can leave a note without an account (`presence_coin_encouragements`, keyed to the batch so the whole run shares it). Lincoln asked for this on 2026-10-25: people saying the coin made their day, and encouraging the next finder. It stays bounded: the latest 30, no likes, no counts to chase.
   - Shows at once unless it has a link, email, phone number, @handle, crude language, or all caps. Then it is **held** for a person in Laser → Tokens.
   - 3 per person per hour. Three different people flagging a note holds it, unless a person already reviewed and kept it.
   - **What the wall asks for** is set per run with `wall_mode` in the batch notes. The default asks for a word for the next finder. `"wall_mode": "thankful"` (first used on the Thankful = Joyful coin, owner direction 2026-11-11) asks "What are you thankful for today?" and saves the note as `kind = 'thankful'`.
   - **Carrying something hard today?** sits under the wall on every open run. The finder chooses: **keep it private**, which opens Spark of Hope's check-in (`spark-of-hope.com/whats-going-on`), or **share it to help someone**, which saves a note with `kind = 'struggle'`. A struggle note is always **held** until a person reads it in Laser → Tokens. The 988 line is always shown there, because a held note is not read right away.
   - **Spark of Hope shows the notes too.** `spark_hope_notes()` (SQL `006`) returns the notes currently shown, with the coin's words, and Spark's Hope Stories page lists them. Hiding a note in Laser removes it from both places.
   - **A coin can open on Spark of Hope instead** (owner direction, 2026-11-11: "I need to be able to send people to Spark of Hope as well, not just Presence"). `spark-of-hope.com/t/{code}` shows the same run in Spark's own pages, with the check-in right there. It reads the run from this API and saves and flags notes through it (`lib/cors.ts` lets Spark's sites call it from the browser), so there is still one filter, one rate limit and one review queue. Laser's run editor has "The QR opens on" (`qr_home` in the batch notes), and the engraving card's QR follows it.
4. **Find each other.** Facebook / Instagram group links (`facebook_url`, `instagram_url`, which must be https on those hosts), plus meeting up in person and finding a church. A group link that does not exist yet is not shown. Empty boards stay empty.
5. **Pass it on.** Share sheet, or "leave it where someone else will find it".
6. **Why we are doing this + Support this ministry.** `why_text` (default in `lib/tokens.ts`), `donate_url` (default `https://unitedundergod.org/give`), and `sponsor_name` if a sponsor paid for the run.

All of these live in the batch's `notes` JSON, the same place Laser already keeps `kind`, `material`, and `sponsor_name`.

**Scripture is paraphrased** (owner direction, 2026-10-25). Coins are small, and the point is hope for someone lonely, anxious, afraid, down, or worn out, so the words are plain and short. `verse_style: "paraphrase"` makes the page say "Inspired by Isaiah 41:10" with a link to read the full verse. Each paraphrase in Laser's library was checked against the Berean text so it says what the verse says. Older runs without `verse_style` are treated as exact Berean quotes and keep the BSB line.

**The address follows the wording.** A new run gets `/t/you-are-loved`; if that is taken, `you-are-loved-vidalia`, then `-2`. Lookups are case-insensitive. Shorter words make a smaller QR, which matters on a small coin.

Finds: each scan logs one `presence_coin_scans` row with `kind='found'` (once per browser session, and once per person per day), so a run can say how many people found one.

## Weekly meetups (owner, 2026-11-19)

Meetup coins are made in Laser → Tokens (Spark of Hope's admin makes the encouraging coins). A wave becomes a weekly meetup when Edit page has **Every** (day) and **At** (time), plus a place and address. The run page then shows "Every Monday at 10:00 AM · Birdies", the next date or "No meetup Monday, November 24" with the note, and an email sign-up (no account; "also remind me the day before").

- Followers: `presence_meetup_followers` (SQL `007`). Sign-up is `POST /api/tokens/{code}/follow`; every email links to `/meetup/unsubscribe?t=…`.
- Weeks off live in the run notes (`meetup_skips`). Laser's wave card marks a week off or back on and can email followers; "Email everyone following" is for changes.
- Reminders: Laser's daily cron (`/api/tokens/meetups/reminders`, 22:00 UTC) emails followers who asked, the day before a meeting that is on, once per date (`presence_meetup_sends`).
- The schedule math is in `lib/meetup.ts` here and `_next_meetings` in Laser's `tokens_router.py`; keep them the same. Times are Georgia time (America/New_York).
- Printing more: every coin in a wave shares one QR, so Laser's "Make more" opens the same engraving card and the log form.

## Civic runs: coins for a town or Main Street program (owner, 2026-12-02)

A town program can't hand out a ministry page. A run is **civic** when its batch notes have
`"mode": "civic"` (`lib/civic.ts`). The run page then:

- shows no verse, even if one is in the notes, and no "Read the full verse"
- skips the "What were you carrying today?" question and the whole "Carrying something hard" section
  (Spark of Hope, struggle notes, 988)
- drops the church and Kindred tiles, and replaces the chips with the town's own next steps: "What's on
  this weekend" (Neighborly's weekend feed for `zip`, or the run's town) and "Town calendar" (`events_url`,
  https only)
- drops "Support this ministry", the giving fine print and "Get coins for your town"; "Made possible by
  {sponsor_name}" still shows
- uses a plain default "Why we do this" unless `why_text` is set
- adds **"Bring this coin in for a thank-you"** when `thank_yous` lists shops:
  `[{ "business", "gift", "address"?, "when"? }]`, at most 12. **List a shop only after it said yes**, the
  same rule as restaurants.

The meetup card, the note wall, finds and the impact report work the same as on any run. Laser's editor
merges `notes`, so `mode`, `zip`, `events_url` and `thank_yous` set outside its form survive later edits.
Its form has no fields for them yet. Clicks on the town links are not counted yet (the event route and
`presence_coin_events` accept only the existing kinds; counting them needs a migration). Runs without `mode`
are unchanged.

## Towns and purposes (owner, 2026-12-02)

"Make it possible to add the town I need while in the app ... set the purpose of each QR code or wave so the
correct landing page and processes are created to align with the purpose."

- **Towns** live in `presence_towns` (SQL `008`): name, state, ZIP, county, events link, active or paused.
  Laser -> Tokens -> Start a wave has "+ Add a town"; the Library tab lists towns to edit or pause. A run's
  batch notes carry `town` (the slug), and the page reads the town for its name, ZIP (Neighborly's weekend
  feed) and events link (`lib/civic.ts` `withTown`). The run's own notes win if both are set.
- **From**: a ministry or a town (`mode = "civic"`, above).
- **Purpose** (`notes.purpose`; Laser `backend/app/token_purposes.py` owns the list): `encourage`, `meetup`,
  `table`, `place`, `welcome`, `thank_you`. Laser checks what each needs before saving and puts its staff
  jobs on the Tokens board. On this page, `welcome` leads with "Welcome to {town}" and the town's next steps;
  `thank_you` shows the shops; `meetup` shows the meetup card; older runs get a purpose from their kind.
- **Purposes made in the app** (owner: "without an AI agent"): Laser -> Tokens -> Library -> Purposes makes
  one (`presence_coin_purposes`, SQL `009`) built on one of the six. The run's notes carry `purpose` (its slug)
  and `purpose_base`; this page lays out by the base (`runPurpose`) and shows the made purpose's own heading
  and message (`page_heading`, `page_text`) near the top. A new kind of page section still needs code; a
  new use of the existing sections does not.

## Keeping count (for a church or foundation)

| What | Where it is recorded |
|---|---|
| Coins made, planted, given to a group | `presence_coin_drops`, logged in Laser → Tokens → a wave → Log coins (or automatically when a request is marked delivered) |
| A person opening a coin's page | `presence_coin_scans` kind `found`, once per person per day, with town/region/country from Vercel geo headers. No IP kept. |
| Did it help, what they were carrying, taps on group / meetup / church / give / share / request | `presence_coin_events`, anonymous, once per kind per person per run per day |
| Notes left for the next finder | `presence_coin_encouragements` |
| Coin requests | `presence_coin_orders` from `/order` |

`presence_token_impact(since, until)` (SQL `005`) rolls all of it up: coins made and out, towns, finds, people, said it helped, what people were carrying, connections, requests, and breakdowns by town, phrase, and month. It returns aggregates only.

- **`/impact`** on Presence is the shareable report (all time, this year, 90 days). It prints cleanly, is not indexed by search engines, and says plainly when numbers are small. It never shows names.
- **Laser → Tokens → Impact** shows the same numbers inside the admin.

We do not collect age, gender, or other demographics from finders. Asking would make a gift feel like a survey. The optional "what were you carrying today?" tap is the closest thing, and it is the measure that matters for this ministry.

## Coin requests

`/order` lets a person, church, or group ask for coins: how many, who they hope the coins find, wording, where they will go, and when. Nothing is charged. A gift toward the cost is optional and goes to the UUG giving page. The request saves in Presence, then Presence calls Laser `POST /api/tokens/orders/{id}/notify`. That call emails the owner (ADMIN_EMAIL) and thanks the requester, at most once and only for a request less than an hour old. The request then shows under Laser → Tokens → Requests. Marking it delivered logs the coins as given in that town.

## Restaurant outreach

The app drafts the call/email. A human sends it. Status stays **not contacted** until someone logs the call. Never present a restaurant as a partner before they said yes. Never promise a crowd.

## Money (owner-gated)

The run page, `/order`, and `/impact` link to United Under God's existing giving page. That is a donation, not a sale, and nothing has to be fulfilled. Sponsoring a wave, selling plant-packs to other towns, and paid community management are still **not live**. Capture a sponsor name on a wave if someone offers. Do not take payment until fulfillment is proven.

## Doctrine checks

Honor the first notice. Send people off the screen. No courage streaks. Friendship before dating (Kindred, not Aligned Souls, on day one). Empty boards stay empty.
