/**
 * Civic runs (owner, 2026-12-02): coins a town or Main Street program can hand out.
 *
 * A run is civic when its batch notes say `"mode": "civic"`. The coin page then leaves out
 * everything that belongs to the ministry (verse, Spark of Hope, church, giving) and shows the
 * town's own next steps instead: what is on this weekend, the town calendar, and local shops
 * that agreed to thank people who bring the coin in. Runs without the flag are unchanged.
 *
 * Pure functions over the notes JSON, so they are testable without the database.
 */

export type RunMode = "ministry" | "civic";

/** A shop that said yes to giving a small thank-you to anyone who shows the coin. */
export type ThankYou = {
  business: string;
  gift: string;
  address: string | null;
  /** Free text such as "Through December 31" or "Saturdays only". */
  when: string | null;
};

export type CivicLink = { id: string; name: string; href: string };

export const CIVIC_DEFAULT_WHY =
  "This coin is a small invitation: come out, meet a neighbor, and be part of your town. " +
  "The point is not the coin. It is the people you meet because of it.";

const MAX_THANK_YOUS = 12;

function clean(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
}

export function runMode(notes: Record<string, unknown>): RunMode {
  return notes.mode === "civic" ? "civic" : "ministry";
}

/**
 * What a run is for. Set in Laser -> Tokens (LaserEngraving backend/app/token_purposes.py, which owns the
 * list). Runs made before purposes existed get one from what they already have, the same way Laser does.
 */
export type RunPurpose = "encourage" | "meetup" | "table" | "place" | "welcome" | "thank_you" | "church";
const PURPOSES: RunPurpose[] = ["encourage", "meetup", "table", "place", "welcome", "thank_you", "church"];

export function runPurpose(notes: Record<string, unknown>): RunPurpose {
  const p = notes.purpose;
  if (typeof p === "string" && (PURPOSES as string[]).includes(p)) return p as RunPurpose;
  // A purpose made in the app (Laser -> Library -> Purposes) lays out like the built-in it is built on.
  const base = notes.purpose_base;
  if (typeof base === "string" && (PURPOSES as string[]).includes(base)) return base as RunPurpose;
  if (notes.kind === "table") return "table";
  if (notes.kind === "place") return "place";
  if (notes.meetup_weekday !== undefined && notes.meetup_weekday !== "" && notes.meetup_time) return "meetup";
  return "encourage";
}

/** A town from presence_towns (Laser -> Tokens -> Towns). */
export type TownRow = { slug: string; name: string; state: string; zip: string | null; events_url: string | null };

/**
 * The run's town, when its notes name one, fills in what the notes leave out: the ZIP for the weekend
 * feed and the events link. The notes win, so a single run can still point somewhere else.
 */
export function withTown(notes: Record<string, unknown>, town: TownRow | null): Record<string, unknown> {
  if (!town) return notes;
  return {
    ...notes,
    zip: notes.zip || town.zip || undefined,
    events_url: notes.events_url || town.events_url || undefined,
  };
}

export function townName(town: TownRow | null, fallback: string): string {
  return town ? `${town.name}, ${town.state}` : fallback;
}

/**
 * `thank_yous` in the notes: an array of { business, gift, address?, when? }.
 * Laser stores notes as JSON text, so the array may also arrive as a JSON string.
 * Entries without both a business and a gift are dropped: an offer must say who and what.
 */
export function parseThankYous(raw: unknown): ThankYou[] {
  let list: unknown = raw;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const out: ThankYou[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const business = clean(o.business, 80);
    const gift = clean(o.gift, 160);
    if (!business || !gift) continue;
    out.push({ business, gift, address: clean(o.address, 120), when: clean(o.when, 80) });
    if (out.length >= MAX_THANK_YOUS) break;
  }
  return out;
}

/** Only https links leave the page. */
function https(v: unknown): string | null {
  const t = clean(v, 500);
  if (!t) return null;
  try {
    const u = new URL(t);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * The town's next steps. "What's on this weekend" uses Neighborly's feed, which finds events
 * near a ZIP or town name (`zip` in the notes, else the run's town). The town calendar shows
 * only when `events_url` is set.
 */
export function civicLinks(notes: Record<string, unknown>, communityName: string): CivicLink[] {
  const place = clean(notes.zip, 10) || clean(communityName, 60);
  const links: CivicLink[] = [];
  if (place && place !== "this town") {
    links.push({
      id: "weekend",
      name: "What's on this weekend",
      href: `https://neighborly.unitedundergod.org/weekend?q=${encodeURIComponent(place)}`,
    });
  }
  const calendar = https(notes.events_url);
  if (calendar) links.push({ id: "calendar", name: "Town calendar", href: calendar });
  links.push({ id: "presence", name: "Meet up with people", href: "/" });
  return links;
}

/** A purpose made in the app, when the run uses one: its slug, or null for a built-in or older run. */
export function madePurposeSlug(notes: Record<string, unknown>): string | null {
  const p = notes.purpose;
  if (typeof p !== "string" || (PURPOSES as string[]).includes(p)) return null;
  return /^[a-z0-9]+(_[a-z0-9]+)*$/.test(p) ? p : null;
}
