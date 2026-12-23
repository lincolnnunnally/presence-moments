"use client";

import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createPresenceClient } from "@/lib/supabase";
import { GIVE_ORG, SPARK_CHECKIN_URL, TOKEN_HANDOFFS, formatInvite, type Encouragement, type PublicWave } from "@/lib/tokens";
import { fullVerseUrl } from "@/lib/geo";
import CoinEmblem from "./CoinEmblem";
import ChurchWelcome from "./ChurchWelcome";

type Props = { initial: PublicWave; initialWall: Encouragement[] };

const WALL_PROMPTS = [
  "This made my day better. I hope yours is good too.",
  "Whoever finds the next one: you are not alone.",
  "I needed this today. Passing it on.",
];

const THANKFUL_PROMPTS = [
  "My neighbor waved at me this morning.",
  "A warm meal, and someone to share it with.",
  "I woke up today. That counts.",
];

/** What the wall asks for, by the run's wall_mode. */
const WALL_COPY = {
  encourage: {
    heading: "Leave a note for the next finder",
    sub: "Write a few kind words. Whoever finds a coin like yours will read them here.",
    label: "Your encouragement",
    prompts: WALL_PROMPTS,
    thanks: "Thank you. The next person who finds one of these will read that.",
    empty: "Be the first to leave a note.",
  },
  thankful: {
    heading: "What are you thankful for today?",
    sub: "Name one thing, big or small. The next person who finds a coin will read it, and it may help them find one of their own.",
    label: "Something you are thankful for",
    prompts: THANKFUL_PROMPTS,
    thanks: "Thank you. Saying it out loud is the practice. Someone else will read that and look for their own.",
    empty: "Be the first to name something.",
  },
} as const;

const CARRYING: [string, string][] = [
  ["lonely", "Loneliness"],
  ["anxious", "Worry"],
  ["afraid", "Fear"],
  ["down", "Feeling low"],
  ["weary", "Tiredness"],
  ["grief", "Grief"],
  ["normal", "Just a normal day"],
];

/** First sentence shows; the rest waits behind "Read more". */
function splitFirst(text: string): [string, string] {
  const m = text.match(/^([\s\S]+?[.!?])\s+([\s\S]+)$/);
  return m ? [m[1], m[2]] : [text, ""];
}

const AVATAR_TONES = ["#0f766e", "#b45309", "#7c3aed", "#be185d", "#1d4ed8", "#4d7c0f"];
function avatarTone(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

function ago(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(mins) || mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function TokenCard({ initial, initialWall }: Props) {
  const sb = createPresenceClient();
  const [wave, setWave] = useState(initial);
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [wall, setWall] = useState<Encouragement[]>(initialWall);
  const [wallName, setWallName] = useState("");
  const [wallMessage, setWallMessage] = useState("");
  const [wallTrap, setWallTrap] = useState("");
  const [wallNote, setWallNote] = useState("");
  const [wallError, setWallError] = useState("");
  const [wallBusy, setWallBusy] = useState(false);
  const [hardOpen, setHardOpen] = useState(false);
  const [hardMessage, setHardMessage] = useState("");
  const [hardName, setHardName] = useState("");
  const [hardTrap, setHardTrap] = useState("");
  const [hardBusy, setHardBusy] = useState(false);
  const [hardError, setHardError] = useState("");
  const [hardSent, setHardSent] = useState(false);
  const [reported, setReported] = useState<Record<string, boolean>>({});
  const [showAuth, setShowAuth] = useState(false);
  const [shared, setShared] = useState("");
  const [helped, setHelped] = useState<"" | "yes" | "a_little" | "not_today">("");
  const [carrying, setCarrying] = useState("");
  const [rsvpNote, setRsvpNote] = useState("");
  const [rsvpError, setRsvpError] = useState("");
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [followEmail, setFollowEmail] = useState("");
  const [followRemind, setFollowRemind] = useState(true);
  const [followTrap, setFollowTrap] = useState("");
  const [followBusy, setFollowBusy] = useState(false);
  const [followNote, setFollowNote] = useState("");
  const [followError, setFollowError] = useState("");

  const displayName = useMemo(() => {
    return (
      (user?.user_metadata as { display_name?: string } | undefined)?.display_name ||
      user?.email?.split("@")[0] ||
      "A neighbor"
    );
  }, [user]);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    try {
      const k = `token-found-${initial.code}`;
      if (!sessionStorage.getItem(k)) {
        sessionStorage.setItem(k, "1");
        fetch(`/api/tokens/${encodeURIComponent(initial.code)}?found=1`).catch(() => {});
      }
    } catch {
      fetch(`/api/tokens/${encodeURIComponent(initial.code)}?found=1`).catch(() => {});
    }
    try {
      const prior = localStorage.getItem(`token-helped-${initial.code}`);
      if (prior === "yes" || prior === "a_little" || prior === "not_today") setHelped(prior);
    } catch {
      /* private mode */
    }
    return () => sub.subscription.unsubscribe();
  }, [sb, initial.code]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!sb) return;
    setAuthError("");
    setAuthBusy(true);
    try {
      if (authMode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, displayName: name }),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
          setAuthError(d.error || "Could not create your account.");
          return;
        }
      }
      const { error } = await sb.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        setAuthError(
          authMode === "signup"
            ? "Account created, but sign-in failed. Try signing in."
            : "That email and password did not match. Try again.",
        );
      }
    } catch {
      setAuthError("Something went wrong. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function leaveWord(e: React.FormEvent) {
    e.preventDefault();
    setWallError("");
    setWallNote("");
    setWallBusy(true);
    try {
      const session = sb ? (await sb.auth.getSession()).data.session : null;
      const token = session?.access_token;
      const res = await fetch(`/api/tokens/${encodeURIComponent(wave.code)}/encourage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: wallName || (user ? displayName : ""),
          message: wallMessage,
          website: wallTrap,
          kind: wave.wall_mode === "thankful" ? "thankful" : "encouragement",
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWallError(d.error || "Could not save that.");
        return;
      }
      if (d.status === "shown" && d.encouragement) {
        setWall((w) => [d.encouragement as Encouragement, ...w]);
        setWave((w) => ({ ...w, encouragement_count: w.encouragement_count + 1 }));
        setWallNote(WALL_COPY[wave.wall_mode].thanks);
      } else {
        setWallNote("Thank you. Someone will read it before it goes up on the page.");
      }
      setWallMessage("");
    } catch {
      setWallError("Something went wrong. Please try again.");
    } finally {
      setWallBusy(false);
    }
  }

  async function shareHard(e: React.FormEvent) {
    e.preventDefault();
    setHardError("");
    setHardBusy(true);
    try {
      const res = await fetch(`/api/tokens/${encodeURIComponent(wave.code)}/encourage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: hardName, message: hardMessage, website: hardTrap, kind: "struggle" }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        setHardError(d.error || "Could not save that.");
        return;
      }
      setHardSent(true);
      setHardMessage("");
    } catch {
      setHardError("Something went wrong. Please try again.");
    } finally {
      setHardBusy(false);
    }
  }

  async function report(id: string) {
    if (reported[id]) return;
    if (!window.confirm("Flag this note as not belonging here? A person will look at it.")) return;
    setReported((r) => ({ ...r, [id]: true }));
    const res = await fetch(`/api/tokens/${encodeURIComponent(wave.code)}/encourage/${id}/report`, { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (d.hidden) setWall((w) => w.filter((x) => x.id !== id));
  }

  function openAuth() {
    setShowAuth(true);
    setTimeout(() => document.getElementById("sign-in")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  /** Anonymous, counted once per person per day for the impact report. Never blocks the tap. */
  function track(kind: string, detail?: string) {
    const url = `/api/tokens/${encodeURIComponent(wave.code)}/event`;
    const body = JSON.stringify({ kind, detail });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) return;
    } catch {
      /* fall through */
    }
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }

  function answerHelped(v: "yes" | "a_little" | "not_today") {
    setHelped(v);
    track("helped", v);
    try {
      localStorage.setItem(`token-helped-${wave.code}`, v);
    } catch {
      /* private mode */
    }
  }

  function answerCarrying(v: string) {
    setCarrying(v);
    track("carrying", v);
  }

  async function passItOn() {
    const url = window.location.href.split("?")[0];
    const text = `${wave.front_text.charAt(0)}${wave.front_text.slice(1).toLowerCase()}. Someone left this for a stranger to find.`;
    try {
      track("share");
      if (navigator.share) {
        await navigator.share({ title: "A coin found me", text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared("Link copied.");
    } catch {
      /* the person closed the share sheet */
    }
  }

  async function followMeetup(e: React.FormEvent) {
    e.preventDefault();
    setFollowError("");
    setFollowNote("");
    setFollowBusy(true);
    try {
      const res = await fetch(`/api/tokens/${encodeURIComponent(wave.code)}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: followEmail, remind: followRemind, website: followTrap }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        setFollowError(d.error || "Could not save that.");
        return;
      }
      setFollowNote(
        followRemind
          ? "You are on the list. We will email you the day before each meetup, and if a week is off or anything changes."
          : "You are on the list. We will email you only if a week is off or anything changes.",
      );
      setFollowEmail("");
    } catch {
      setFollowError("Something went wrong. Please try again.");
    } finally {
      setFollowBusy(false);
    }
  }

  async function rsvp(status: "going" | "maybe") {
    setRsvpError("");
    setRsvpNote("");
    if (!sb || !user) {
      setRsvpError("Sign in first so we know who is coming.");
      return;
    }
    setRsvpBusy(true);
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch(`/api/tokens/${encodeURIComponent(wave.code)}/rsvp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ status }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setRsvpError(d.error || "Could not save that.");
      setRsvpBusy(false);
      return;
    }
    if (status === "going") {
      setRsvpNote("You have a seat. The win is the table — not this screen.");
      setWave((w) => ({ ...w, going_count: w.going_count + 1 }));
    } else {
      setRsvpNote("No pressure. The invitation will still be here.");
    }
    setRsvpBusy(false);
  }

  const invite = formatInvite(wave.invite_at);
  // Handoffs already shown as photo tiles; the rest become small chips.
  const friendTile = !wave.facebook_url && !wave.instagram_url;
  const onTiles = ["presence", "church", ...(friendTile ? ["kindred"] : [])];
  // Civic runs (a town or Main Street program) leave out the ministry, church and giving parts.
  const civic = wave.mode === "civic";
  const placeLine = [wave.place_name, wave.place_address, wave.place_city].filter(Boolean).join(" · ");

  return (
    <div id="app">
      <header className="header">
        <div className="header-inner">
          <a className="logo" href="/">
            <span className="logo-icon">🌿</span>
            <span className="logo-text">Presence</span>
          </a>
          <nav className="nav">
            <a className="nav-btn" href="/found">
              Found a coin?
            </a>
          </nav>
        </div>
      </header>

      <main className="view token-view">
        <div className="coin-hero">
          {wave.front_image_url ? (
            <div className="coin-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wave.front_image_url} alt={`The front of your coin: ${wave.front_text}`} />
            </div>
          ) : (
            <CoinEmblem design={wave.design} label={`The front of your coin: ${wave.front_text}`} />
          )}
          <p className="token-kicker">A coin found you</p>
          <h1 className="token-front">{wave.front_text}</h1>
        </div>
        {wave.closed ? (
          <p className="hero-sub">This invitation has passed. You are still wanted. Here is a next step.</p>
        ) : (
          <p className="token-message">{wave.web_message}</p>
        )}

        {(wave.verse_text || wave.back_image_url || (wave.back_text && wave.back_text !== "Scan me")) && (
          <figure className={`coin-back${wave.back_image_url ? " has-photo" : ""}`}>
            {wave.back_image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="coin-back-photo" src={wave.back_image_url} alt="The back of your coin" />
            )}
            <div>
              <p className="token-kicker">On the back of your coin</p>
              {wave.verse_text ? (
                <>
                  <blockquote>{wave.verse_text}</blockquote>
                  {wave.verse_ref && (
                    <p className="coin-ref">
                      {wave.verse_style === "paraphrase" ? `Inspired by ${wave.verse_ref}` : wave.verse_ref}
                      {wave.verse_style === "paraphrase" && fullVerseUrl(wave.verse_ref) && (
                        <>
                          {" · "}
                          <a href={fullVerseUrl(wave.verse_ref) as string} target="_blank" rel="noopener noreferrer">
                            Read the full verse
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </>
              ) : (
                <blockquote>{wave.back_text}</blockquote>
              )}
            </div>
          </figure>
        )}

        {wave.story && (
          <details className="token-more">
            <summary>A little more about this message</summary>
            {wave.story.split(/\n{2,}/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </details>
        )}

        {!wave.closed && (wave.purpose_heading || wave.purpose_text) && (
          <div className="culture-card purpose-card" data-testid="purpose-card" style={{ marginBottom: 18 }}>
            {wave.purpose_heading && <h2>{wave.purpose_heading}</h2>}
            {wave.purpose_text &&
              wave.purpose_text.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
          </div>
        )}

        {!wave.closed && !civic && wave.purpose === "church" && wave.church && (
          <ChurchWelcome church={wave.church} onVisit={() => track("click_church")} />
        )}

        {!wave.closed && civic && wave.purpose === "welcome" && (
          <div className="culture-card welcome-card" data-testid="welcome" style={{ marginBottom: 18 }}>
            <h2>Welcome to {wave.community_name.split(",")[0]}</h2>
            <p>Glad you are here. This is how to find people and things to do this week.</p>
            <div className="token-actions">
              {wave.civic_links.map((l) => (
                <a key={l.id} className={`btn ${l.id === "weekend" ? "primary" : "secondary"}`} href={l.href}>
                  {l.name}
                </a>
              ))}
            </div>
          </div>
        )}

        {wave.found_count > 1 && (
          <p className="culture-note coin-count">
            {wave.found_count} people have found {wave.run_size > 1 ? "one of these coins" : "this coin"}.
          </p>
        )}

        {!wave.closed && (
          <section className="token-helped" aria-live="polite">
            {!helped ? (
              <>
                <h2>Did this help today?</h2>
                <div className="helped-row">
                  <button type="button" className="btn secondary small" onClick={() => answerHelped("yes")}>
                    Yes
                  </button>
                  <button type="button" className="btn secondary small" onClick={() => answerHelped("a_little")}>
                    A little
                  </button>
                  <button type="button" className="btn secondary small" onClick={() => answerHelped("not_today")}>
                    Not today
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>{helped === "not_today" ? "Thank you for being honest." : "We are so glad."}</h2>
                {helped === "not_today" && (
                  <p className="hero-sub wall-sub">
                    Some days are just hard. You are still loved on this one. If you need someone right now, you can
                    call or text 988, any time.
                  </p>
                )}
                {civic ? null : !carrying ? (
                  <>
                    <p className="hero-sub wall-sub">What were you carrying today?</p>
                    <div className="helped-row">
                      {CARRYING.map(([v, label]) => (
                        <button key={v} type="button" className="chip" onClick={() => answerCarrying(v)}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="hero-sub wall-sub">Thank you. You are not the only one carrying that today.</p>
                )}
              </>
            )}
          </section>
        )}

        {!wave.closed && wave.kind === "place" && wave.notice_prompt && (
          <div className="culture-card">
            <h2>{wave.place_name || "A place to notice"}</h2>
            {placeLine && <p className="moment-place">{placeLine}</p>}
            <p>{wave.notice_prompt}</p>
            {wave.best_time && <p className="culture-note">Best time: {wave.best_time}</p>}
          </div>
        )}

        {!wave.closed && wave.kind === "notice" && !wave.story && wave.purpose !== "welcome" && wave.purpose !== "church" && (
          <div className="culture-card">
            <h2>Right where you are</h2>
            <p>
              You do not have to go hunting. Look up. Look around. If you want a nearby place that helps,
              {wave.place_name ? ` try ${wave.place_name}.` : " a park bench or a west-facing sky is enough."}
            </p>
            {wave.notice_prompt && <p className="culture-note">{wave.notice_prompt}</p>}
          </div>
        )}

        {!wave.closed && wave.meetup && (
          <div className="culture-card meetup-card" data-testid="meetup">
            <h2>
              Every {wave.meetup.weekday} at {wave.meetup.time}
              {wave.meetup.place ? ` · ${wave.meetup.place}` : ""}
            </h2>
            {wave.meetup.address && <p className="moment-place">{wave.meetup.address}</p>}
            {wave.meetup.upcoming[0] && (
              <p className="meetup-next" data-testid="meetup-next">
                {wave.meetup.upcoming[0].skipped ? (
                  <>
                    <strong>No meetup {wave.meetup.upcoming[0].label}.</strong>
                    {wave.meetup.upcoming[0].note ? ` ${wave.meetup.upcoming[0].note}` : ""}
                    {wave.meetup.upcoming.find((m) => !m.skipped)
                      ? ` Next: ${wave.meetup.upcoming.find((m) => !m.skipped)!.label}.`
                      : ""}
                  </>
                ) : (
                  <>
                    <strong>Next: {wave.meetup.upcoming[0].label}</strong> at {wave.meetup.time}.
                  </>
                )}
              </p>
            )}
            {wave.meetup.upcoming.slice(1).some((m) => m.skipped) && (
              <p className="culture-note">
                Also off:{" "}
                {wave.meetup.upcoming
                  .slice(1)
                  .filter((m) => m.skipped)
                  .map((m) => m.label + (m.note ? ` (${m.note})` : ""))
                  .join("; ")}
                .
              </p>
            )}
            <p>Come as you are. You do not have to know anyone, and you do not have to stay long.</p>
            {wave.invite_notes && <p className="culture-note">{wave.invite_notes}</p>}
            <form onSubmit={followMeetup} className="wall-form meetup-follow">
              <label className="meetup-label" htmlFor="meetup-email">
                Get an email if a week is off or anything changes
              </label>
              <div className="wall-row">
                <input
                  id="meetup-email"
                  type="email"
                  required
                  maxLength={254}
                  value={followEmail}
                  onChange={(e) => setFollowEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
                <button className="btn primary" type="submit" disabled={followBusy || !followEmail.includes("@")}>
                  {followBusy ? "…" : "Keep me posted"}
                </button>
              </div>
              <label className="meetup-check">
                <input type="checkbox" checked={followRemind} onChange={(e) => setFollowRemind(e.target.checked)} />
                Also remind me the day before
              </label>
              <input
                className="wall-trap"
                tabIndex={-1}
                autoComplete="off"
                value={followTrap}
                onChange={(e) => setFollowTrap(e.target.value)}
                aria-hidden="true"
                name="website"
              />
              {followError && <p className="auth-error">{followError}</p>}
              {followNote && <p className="wall-thanks" role="status">{followNote}</p>}
              <p className="wall-fine">No account needed. Every email has a link to stop them.</p>
            </form>
          </div>
        )}

        {!wave.closed && wave.kind === "table" && !wave.meetup && (
          <div className="culture-card">
            <h2>A table is waiting</h2>
            <p>
              {invite ? `${invite}` : "A meal with other people who found a coin like this."}
              {wave.place_name ? ` at ${wave.place_name}` : ""}.
            </p>
            {placeLine && <p className="moment-place">{placeLine}</p>}
            <p>
              Come as you are. You do not have to know anyone. A few people may come — we will not pretend it is a
              crowd. Buy your own food. The point is belonging.
            </p>
            {wave.invite_notes && <p className="culture-note">{wave.invite_notes}</p>}
            {wave.going_count > 0 && (
              <p className="culture-note">
                {wave.going_count} {wave.going_count === 1 ? "person has" : "people have"} said they are coming.
              </p>
            )}
            {user ? (
              <div className="token-actions">
                <button className="btn primary" disabled={rsvpBusy} onClick={() => rsvp("going")}>
                  {rsvpBusy ? "…" : "I will come"}
                </button>
                <button className="btn secondary" disabled={rsvpBusy} onClick={() => rsvp("maybe")}>
                  Maybe
                </button>
              </div>
            ) : (
              <p className="culture-note">
                <button type="button" className="link-btn" onClick={openAuth}>
                  Sign in
                </button>{" "}
                to say you are coming, so the table knows how many chairs to pull up.
              </p>
            )}
            {rsvpError && <p className="auth-error">{rsvpError}</p>}
            {rsvpNote && <p className="auth-fine">{rsvpNote}</p>}
          </div>
        )}

        {!wave.closed && civic && wave.thank_yous.length > 0 && (
          <section className="culture-card thank-yous" aria-labelledby="thanks-heading" data-testid="thank-yous">
            <h2 id="thanks-heading">Bring this coin in for a thank-you</h2>
            <p>These local shops said yes. Show them the coin, say hello, and they will thank you for coming in.</p>
            <ul className="thank-list">
              {wave.thank_yous.map((t) => (
                <li key={t.business}>
                  <strong>{t.business}</strong>: {t.gift}
                  {(t.address || t.when) && (
                    <span className="culture-note"> · {[t.address, t.when].filter(Boolean).join(" · ")}</span>
                  )}
                </li>
              ))}
            </ul>
            <p className="wall-fine">One thank-you per person per shop. Keep the coin, or pass it on.</p>
          </section>
        )}

        <section className="token-wall" aria-labelledby="wall-heading">
          <div className="photo-band">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/token/note.jpg" alt="" loading="lazy" />
            <div>
              <h2 id="wall-heading">{WALL_COPY[wave.wall_mode].heading}</h2>
              <p>{WALL_COPY[wave.wall_mode].sub}</p>
            </div>
          </div>
          {!wave.closed && (
            <form onSubmit={leaveWord} className="wall-form">
              <textarea
                required
                minLength={3}
                maxLength={500}
                rows={2}
                value={wallMessage}
                onChange={(e) => setWallMessage(e.target.value)}
                placeholder={
                  WALL_COPY[wave.wall_mode].prompts[wave.code.length % WALL_COPY[wave.wall_mode].prompts.length]
                }
                aria-label={WALL_COPY[wave.wall_mode].label}
              />
              <div className="wall-row">
                <input
                  type="text"
                  maxLength={40}
                  value={wallName}
                  onChange={(e) => setWallName(e.target.value)}
                  placeholder={user ? displayName : "Your first name (optional)"}
                  aria-label="Name to show (optional)"
                />
                <button className="btn primary" type="submit" disabled={wallBusy || wallMessage.trim().length < 3}>
                  {wallBusy ? "…" : "Share"}
                </button>
              </div>
              <input
                className="wall-trap"
                tabIndex={-1}
                autoComplete="off"
                value={wallTrap}
                onChange={(e) => setWallTrap(e.target.value)}
                aria-hidden="true"
                name="website"
              />
              {wallError && <p className="auth-error">{wallError}</p>}
              {wallNote && <p className="wall-thanks">{wallNote}</p>}
              <p className="wall-fine">No account needed. Keep it kind.</p>
            </form>
          )}
          {wall.length > 0 ? (
            <ul className="wall-list">
              {wall.map((n) => (
                <li key={n.id} className="note-card">
                  <span className="avatar" style={{ background: avatarTone(n.display_name) }} aria-hidden="true">
                    {(n.display_name.trim()[0] || "•").toUpperCase()}
                  </span>
                  <div className="note-body">
                    <p className="wall-message">{n.message}</p>
                    <p className="wall-meta">
                      <span>
                        {n.display_name} · {ago(n.created_at)}
                      </span>
                      <button
                        type="button"
                        className="wall-flag"
                        onClick={() => report(n.id)}
                        disabled={!!reported[n.id]}
                        aria-label="Flag this note"
                      >
                        {reported[n.id] ? "Flagged" : "Flag"}
                      </button>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="wall-empty">{WALL_COPY[wave.wall_mode].empty}</p>
          )}
        </section>

        {/* Owner direction, 2026-11-11: a finder who is carrying something hard
            chooses. Keep it private (Spark of Hope's check-in), or share it so
            someone else feels less alone, which a person reads before it shows. */}
        {!wave.closed && !civic && (
          <section className="token-hard" aria-labelledby="hard-heading">
            <h2 id="hard-heading">Carrying something hard today?</h2>
            <p className="hero-sub wall-sub">
              You do not have to feel fine to be here. If today is heavy, you can say so. You choose who sees it.
            </p>
            {hardSent ? (
              <p className="wall-thanks" role="status">
                Thank you for trusting us with that. A person will read it before anyone else sees it.
              </p>
            ) : (
              <>
                <div className="hard-choices">
                  <a
                    className="hard-choice"
                    href={SPARK_CHECKIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <strong>Keep it private</strong>
                    <span>Write it in Spark of Hope. Only you see it, and you get one small step to take.</span>
                  </a>
                  <button
                    type="button"
                    className="hard-choice"
                    aria-expanded={hardOpen}
                    onClick={() => setHardOpen((v) => !v)}
                  >
                    <strong>Share it to help someone</strong>
                    <span>Someone else is carrying the same thing. A person reads your words before they are shown.</span>
                  </button>
                </div>
                {hardOpen && (
                  <form onSubmit={shareHard} className="wall-form hard-form">
                    <textarea
                      required
                      minLength={3}
                      maxLength={500}
                      rows={3}
                      value={hardMessage}
                      onChange={(e) => setHardMessage(e.target.value)}
                      placeholder="What are you going through?"
                      aria-label="What you are going through"
                    />
                    <div className="wall-row">
                      <input
                        type="text"
                        maxLength={40}
                        value={hardName}
                        onChange={(e) => setHardName(e.target.value)}
                        placeholder="First name (optional)"
                        aria-label="Name to show (optional)"
                      />
                      <button className="btn primary" type="submit" disabled={hardBusy || hardMessage.trim().length < 3}>
                        {hardBusy ? "…" : "Share"}
                      </button>
                    </div>
                    <input
                      className="wall-trap"
                      tabIndex={-1}
                      autoComplete="off"
                      value={hardTrap}
                      onChange={(e) => setHardTrap(e.target.value)}
                      aria-hidden="true"
                      name="website"
                    />
                    {hardError && <p className="auth-error">{hardError}</p>}
                    <p className="wall-fine">
                      No account needed. Leave out other people&apos;s names. This is not read right away.
                    </p>
                  </form>
                )}
              </>
            )}
            <p className="hard-crisis">
              If you are thinking about hurting yourself, you can reach a real person right now:{" "}
              <a href="tel:988">call 988</a> or <a href="sms:988">text 988</a>. Free, any time.
            </p>
          </section>
        )}

        <section className="token-gather">
          <h2>Find each other</h2>
          {wave.gather_text && <p className="hero-sub wall-sub">{wave.gather_text}</p>}
          <div className="tiles">
            {wave.facebook_url && (
              <a className="tile" href={wave.facebook_url} target="_blank" rel="noopener noreferrer" onClick={() => track("click_facebook")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/img/token/fellowship.jpg" alt="" loading="lazy" />
                <span>Join the group</span>
              </a>
            )}
            {wave.instagram_url && (
              <a className="tile" href={wave.instagram_url} target="_blank" rel="noopener noreferrer" onClick={() => track("click_instagram")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/img/token/fountain.jpg" alt="" loading="lazy" />
                <span>See where coins turn up</span>
              </a>
            )}
            <a
              className={`tile${civic && !wave.facebook_url && !wave.instagram_url ? " tile-wide" : ""}`}
              href="/"
              onClick={() => track("click_meetup")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/token/coffee.jpg" alt="" loading="lazy" />
              <span>Meet for coffee</span>
            </a>
            {!civic && (
              <a className="tile" href="https://churchconnect.cloud/" target="_blank" rel="noopener noreferrer" onClick={() => track("click_church")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/img/token/church.jpg" alt="" loading="lazy" />
                <span>Find a church</span>
              </a>
            )}
            {friendTile && !civic && (
              <a className="tile tile-wide" href="https://kindred.unitedundergod.org/">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/img/token/porch-talk.jpg" alt="" loading="lazy" />
                <span>Make a friend</span>
              </a>
            )}
          </div>
          <div className="hope-chips">
            {civic
              ? wave.civic_links
                  .filter((l) => l.id !== "presence")
                  .map((l) => (
                    // Not counted yet: the event route and presence_coin_events only accept the existing kinds.
                    <a key={l.id} className="chip" href={l.href}>
                      {l.name}
                    </a>
                  ))
              : TOKEN_HANDOFFS.filter((h) => !onTiles.includes(h.id)).map((h) => (
                  <a key={h.id} className="chip" href={h.href} title={h.when}>
                    {h.name}
                  </a>
                ))}
          </div>
        </section>

        <section className="token-pass">
          <button type="button" className="btn secondary pass-btn" onClick={passItOn}>
            Send this to someone who needs it
          </button>
          {shared && <p className="auth-fine">{shared}</p>}
        </section>

        {!user && showAuth && (
          <form id="sign-in" className="auth-card" onSubmit={handleAuth} style={{ marginTop: 24 }}>
            <p className="token-kicker">One login. You are the same person here as everywhere else.</p>
            {authMode === "signup" && (
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="First name (optional)"
              />
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
            />
            {authError && <p className="auth-error">{authError}</p>}
            <button type="submit" className="btn primary full" disabled={authBusy}>
              {authBusy ? "…" : authMode === "signup" ? "Create account" : "Sign in"}
            </button>
            <button
              type="button"
              className="back-btn"
              onClick={() => setAuthMode(authMode === "signup" ? "signin" : "signup")}
            >
              {authMode === "signup" ? "I already have an account" : "I need an account"}
            </button>
          </form>
        )}

        {user && (
          <p className="culture-note" style={{ marginTop: 18 }}>
            Signed in as {displayName}. The win is off this screen.
          </p>
        )}

        <footer className="token-why">
          <div className="photo-band">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/token/porch-give.jpg" alt="" loading="lazy" />
            <div>
              <h2>Why we do this</h2>
              <p>{splitFirst(wave.why_text)[0]}</p>
            </div>
          </div>
          {splitFirst(wave.why_text)[1] && (
            <details className="token-more">
              <summary>Read more</summary>
              {splitFirst(wave.why_text)[1]
                .split(/\n{2,}/)
                .map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
            </details>
          )}
          {wave.sponsor_name && <p className="culture-note">Made possible by {wave.sponsor_name}.</p>}
          {!civic && (
          <>
          <div className="why-actions">
            <a
              className="btn primary"
              href={wave.give_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("click_give")}
            >
              Support this ministry
            </a>
            <a className="btn secondary" href="/order" onClick={() => track("click_order")}>
              Get coins for your town
            </a>
          </div>
          <p className="auth-fine">
            Gifts go to {GIVE_ORG.replace(/\.$/, "")}. Coins are free to churches and groups.
          </p>
          </>
          )}
          {wave.verse_text && wave.verse_style === "quote" && (
            <p className="auth-fine">Scripture quoted from the Berean Standard Bible (BSB).</p>
          )}
          {!user && !showAuth && (
            <p className="auth-fine">
              <button type="button" className="link-btn" onClick={openAuth}>
                Sign in
              </button>
            </p>
          )}
        </footer>
      </main>
    </div>
  );
}
