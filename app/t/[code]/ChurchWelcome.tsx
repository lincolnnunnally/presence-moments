"use client";

import { useState } from "react";
import type { ChurchWelcome as Church } from "@/lib/church-welcome";

/**
 * A church welcome coin (lib/church-welcome.ts): the church's welcome from its pastor and a button to its page.
 * The video is a plain button until the finder presses play, so nothing loads from the video site before that.
 */
export default function ChurchWelcome({ church, onVisit }: { church: Church; onVisit: () => void }) {
  const [playedSrc, setPlayedSrc] = useState<string | null>(null);
  const name = church.name || "this church";
  const playing = !!church.embed_url && playedSrc === church.embed_url;
  return (
    <div className="culture-card church-welcome" data-testid="church-welcome" style={{ marginBottom: 18 }}>
      <h2>{church.name ? `A welcome from ${church.name}` : "A church would love to meet you"}</h2>
      {church.embed_url && (
        <div className="church-welcome-video">
          {playing ? (
            <iframe
              src={church.embed_url}
              title={`A welcome from ${name}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <button type="button" onClick={() => setPlayedSrc(church.embed_url)} data-testid="church-welcome-play">
              <span className="church-welcome-play" aria-hidden="true">▶</span>
              <span>Watch the welcome from the pastor</span>
            </button>
          )}
        </div>
      )}
      <p>
        {church.embed_url
          ? "Come as you are. Their page has when they meet, where, and what to expect."
          : `Come as you are. ${church.name ? `${church.name}'s` : "The church's"} page has when they meet, where, and what to expect.`}
      </p>
      <div className="token-actions">
        <a className="btn primary" href={church.page_url} target="_blank" rel="noopener noreferrer" onClick={onVisit}>
          {church.name ? `Visit ${church.name}` : "Visit the church"}
        </a>
      </div>
    </div>
  );
}
