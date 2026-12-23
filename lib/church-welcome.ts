/**
 * Church welcome coins (owner, 2026-12-23). A run whose purpose is "church" (Laser -> Tokens) names a church's
 * page on ChurchConnect by its slug (notes.church_page). The coin page asks ChurchConnect for that church and
 * shows the welcome video its pastor chose to show (ChurchConnect backend/utils/welcome_video.py), with a button
 * to the church's page. When the church shows no welcome, or ChurchConnect does not answer, the page has the
 * button alone, so the coin always leads somewhere.
 *
 * The link rules match ChurchConnect's (src/lib/embeddableWatchUrl.ts, src/lib/welcomeVideo.ts): one YouTube,
 * Facebook or Vimeo video, played in place. YouTube plays from youtube-nocookie. Nothing is loaded from the video
 * site until the finder presses play (WelcomeVideo in TokenCard).
 */

export const CHURCHCONNECT_ORIGIN = "https://www.churchconnect.cloud";

export type ChurchWelcome = {
  name: string;
  /** The church's page on ChurchConnect. */
  page_url: string;
  /** Where the player loads from once the finder presses play. Null: no welcome to show. */
  embed_url: string | null;
};

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;

/** The church page slug Laser stored, or null. */
export function churchSlug(notes: Record<string, unknown>): string | null {
  const v = notes.church_page;
  if (typeof v !== "string") return null;
  const t = v.trim().toLowerCase();
  return SLUG_RE.test(t) ? t : null;
}

function youtubeId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  if (host === "youtu.be") return parts[0] && YOUTUBE_ID.test(parts[0]) ? parts[0] : null;
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    const v = u.searchParams.get("v");
    if (v && YOUTUBE_ID.test(v)) return v;
    if (parts.length >= 2 && ["embed", "live", "shorts"].includes(parts[0]) && YOUTUBE_ID.test(parts[1])) return parts[1];
  }
  return null;
}

function facebookVideo(u: URL): boolean {
  const parts = u.pathname.split("/").filter(Boolean);
  const reel = parts.indexOf("reel");
  if (reel >= 0 && parts[reel + 1]) return true;
  const videos = parts.indexOf("videos");
  if (videos >= 0 && /^\d+$/.test(parts[videos + 1] || "")) return true;
  return parts[0] === "watch" && !!u.searchParams.get("v");
}

/** Where the welcome plays from, after a tap. Null when the link is not one video that can play in place. */
export function welcomeEmbedUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text || text.length > 500 || /\s/.test(text)) return null;
  let u: URL;
  try {
    u = new URL(text);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const yt = youtubeId(u);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}?rel=0&autoplay=1`;
  if (host === "vimeo.com") {
    const id = u.pathname.split("/").filter(Boolean)[0];
    return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}?autoplay=1` : null;
  }
  if ((host === "facebook.com" || host.endsWith(".facebook.com")) && facebookVideo(u)) {
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(text)}&show_text=false`;
  }
  if (host === "fb.watch" && u.pathname.split("/").filter(Boolean)[0]) {
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(text)}&show_text=false`;
  }
  return null;
}

/** ChurchConnect's public record for the church, as the coin page shows it. */
export function churchWelcomeFrom(slug: string, record: unknown): ChurchWelcome | null {
  if (!record || typeof record !== "object") return null;
  const r = record as Record<string, unknown>;
  const name = typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 120)
    : typeof r.church_name === "string" && r.church_name.trim() ? r.church_name.trim().slice(0, 120) : null;
  if (!name) return null;
  return {
    name,
    page_url: `${CHURCHCONNECT_ORIGIN}/church/${slug}`,
    embed_url: welcomeEmbedUrl(r.welcome_video_url),
  };
}

/**
 * Ask ChurchConnect for the church. Public, read-only, and short: a slow answer must not hold the coin page,
 * so after a few seconds the page goes on with the church page button alone.
 */
export async function loadChurchWelcome(slug: string | null, timeoutMs = 3000): Promise<ChurchWelcome | null> {
  if (!slug) return null;
  const fallback: ChurchWelcome = { name: "", page_url: `${CHURCHCONNECT_ORIGIN}/church/${slug}`, embed_url: null };
  try {
    const res = await fetch(`${CHURCHCONNECT_ORIGIN}/api/public/churches/by-slug/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    } as RequestInit);
    if (!res.ok) return fallback;
    return churchWelcomeFrom(slug, await res.json()) || fallback;
  } catch {
    return fallback;
  }
}
