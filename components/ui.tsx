import Link from "next/link";
import { type ReactNode, ViewTransition } from "react";
import { formatShortDate } from "@/lib/format";
import { ONLY_GLOBE_MOVES } from "./Globe";
import { SoundToggle } from "./Sound";
import type { PartyView } from "@/lib/santa";

/**
 * A header on the cranberry, the globe, then the base panel. The main action
 * sits in the dock, fixed at the bottom of the screen on every page. Pass
 * `dock`, or render a <Dock> yourself (anywhere: it's fixed) and set `docked`.
 *
 * The panel and the dock are named for view transitions, so when the globe
 * changes size the panel rides along under it and the dock stays put.
 *
 * `sound` puts the sound switch beside the globe, for pages that make any.
 */
export function Stage({
  header,
  globe,
  dock,
  docked,
  sound,
  className = "",
  children,
}: {
  header?: ReactNode;
  globe: ReactNode;
  dock?: ReactNode;
  docked?: boolean;
  sound?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <main className={`screen${dock || docked ? " has-dock" : ""} ${className}`}>
      {header && <header className="top">{header}</header>}
      <div className="globe-row">
        {globe}
        {sound && <SoundToggle />}
      </div>
      <ViewTransition name="panel" share={ONLY_GLOBE_MOVES} update={ONLY_GLOBE_MOVES} default="none">
        <div className="base">{children}</div>
      </ViewTransition>
      {dock && <Dock>{dock}</Dock>}
    </main>
  );
}

export function Dock({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <ViewTransition name="dock" share={ONLY_GLOBE_MOVES} update={ONLY_GLOBE_MOVES} default="none">
      <div className="dock">
        {note && <p className="dock-note">{note}</p>}
        {children}
      </div>
    </ViewTransition>
  );
}

export function Plaque({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={`plaque inlay ${className}`} style={style}>
      <span className="screw l" />
      <span className="screw r" />
      {children}
    </div>
  );
}

/** A gold-rimmed inlay with an engraved lip, holding a card. */
export function Holder({
  lip,
  href,
  label,
  children,
  style,
}: {
  lip: ReactNode;
  href?: string;
  label?: string;
  children: ReactNode;
  style?: React.CSSProperties;
}) {
  const inner = (
    <>
      <span className="screw l" />
      <span className="screw r" />
      <span className="eng lip">{lip}</span>
      {children}
    </>
  );
  return href ? (
    <Link href={href} aria-label={label} className="holder inlay" style={style}>
      {inner}
    </Link>
  ) : (
    <div className="holder inlay" style={style}>
      {inner}
    </div>
  );
}

/** The latest clue, set into a holder under the name plaque. Nothing when there's no party plan. */
export function ClueHolder({ party, token, style }: { party: PartyView; token: string; style?: React.CSSProperties }) {
  const base = `/p/${token}`;
  if (party.spot) {
    return (
      <Holder lip="Where’s the party?" href={`${base}/tonight`} label="The spot is out. Shake the globe to see it" style={style}>
        <span className="card">
          <span className="clue">The spot is out. One last shake and it’s yours.</span>
          <span className="foot">
            <span>All the clues add up now</span>
            <span className="more">
              Shake it
              <Arrow />
            </span>
          </span>
        </span>
      </Holder>
    );
  }
  if (party.total === 0 && !party.revealDate) return null;

  const latest = party.open.at(-1);
  const next = party.locked[0];
  const text = latest
    ? latest.text
    : next
      ? `The first clue turns up on ${formatShortDate(next.date)}. Patience.`
      : `The spot drops on ${formatShortDate(party.revealDate)}. No clues, just vibes.`;
  const where = latest
    ? `Clue ${latest.number} of ${party.total}${latest.isNew ? " · new today" : ""}`
    : party.total
      ? `0 of ${party.total} out`
      : "";
  return (
    <Holder lip="Where’s the party?" href={`${base}/clues`} label={`Where’s the party? ${where}: ${text} See all clues`} style={style}>
      <span className="card">
        <span className="clue">{text}</span>
        <span className="foot">
          <span>{where}</span>
          <span className="more">
            All clues
            <Arrow />
          </span>
        </span>
      </span>
    </Holder>
  );
}

export function Arrow({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function BackArrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function Star() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l2.5 5.6 6.1.6-4.6 4.1 1.3 6L12 16.2 6.7 19.3l1.3-6L3.4 9.2l6.1-.6z" fill="currentColor" />
    </svg>
  );
}

export function Backspace() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F3DD9C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z" />
      <path d="M12.5 9.5l5 5M17.5 9.5l-5 5" />
    </svg>
  );
}

export function ShakeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3E2D08" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.3 15.2a6 6 0 1 1 9.4 0" />
      <path d="M6.5 15.2h11l1 3.8h-13z" />
      <path d="M10 9.5h.01M13.5 8h.01M12 11.5h.01" />
      <path d="M2.8 8.5c-.9 1.9-.9 4.1 0 6M21.2 8.5c.9 1.9.9 4.1 0 6" />
    </svg>
  );
}

export function PinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

export function GiftIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#F3DD9C" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>
      <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13" />
      <path d="M12 7C10.5 4 7 4 7 6s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3E2D08" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function XIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
