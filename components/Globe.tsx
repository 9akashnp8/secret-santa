/**
 * The snow globe: a glass dome on a lacquered base, drawn in a 390-wide
 * coordinate space and scaled to the screen. Everything below the collar is
 * the base's shoulders; the page content sits in the base panel underneath
 * (see `Stage`). Pure markup, so it works in Server and Client Components.
 */

import { ViewTransition } from "react";

export type SnowState = "calm" | "storm" | "settled";

export interface GlobeShape {
  cx?: number;
  cy: number;
  r: number;
  cut: number;
  /** Height of the base's shoulders below the collar (default 64). */
  shoulder?: number;
  /** Space above the dome (default 10). */
  headroom?: number;
}

interface GlobeProps extends GlobeShape {
  /** Unique per page, for the SVG gradient ids. */
  id: string;
  seed?: number;
  scene?: boolean;
  /** Draws the shake and settle layers. */
  interactive?: boolean;
  snow?: SnowState;
  wobble?: boolean;
  calmCount?: number;
  className?: string;
}

/**
 * Two sizes of the one globe. `stage` when the globe is the moment (home, the
 * shake, the day-of shake); `crest` when it frames what's on the page. Each has
 * a smaller dome for short screens, and the crest has lower shoulders for the
 * PIN page's keypad.
 */
export const GLOBE = {
  stage: { cy: 150, r: 140, cut: 106 },
  stageShort: { cy: 104, r: 100, cut: 76, shoulder: 44, headroom: 4 },
  crest: { cy: 94, r: 84, cut: 63 },
  crestMid: { cy: 88, r: 84, cut: 63, shoulder: 48, headroom: 4 },
  crestShort: { cy: 72, r: 70, cut: 52, shoulder: 36, headroom: 2 },
} satisfies Record<string, GlobeShape>;

export type GlobeSize = "stage" | "crest";

/** Transition type for an update that changes the globe's size. */
export const GLOBE_MOVES = "globe-moves";
/** For a ViewTransition prop: animate only in a `GLOBE_MOVES` transition. */
export const ONLY_GLOBE_MOVES = { [GLOBE_MOVES]: "auto", default: "none" };

const W = 390;
/** Shoulders end this far below the collar; the base panel starts there. */
const SHOULDER = 64;
const HEADROOM = 10;

const n = (v: number) => Math.round(v * 10) / 10;
const pct = (v: number) => Math.round(v * 100000) / 1000;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Pine({ x, by, s }: { x: number; by: number; s: number }) {
  const tiers: [number, number, number][] = [
    [by - 6 * s, by - 32 * s, 17 * s],
    [by - 21 * s, by - 46 * s, 13 * s],
    [by - 35 * s, by - 58 * s, 9 * s],
  ];
  const ay = by - 58 * s;
  return (
    <g>
      <rect x={n(x - 2.6 * s)} y={n(by - 7 * s)} width={n(5.2 * s)} height={n(9 * s)} rx={1} fill="#5A341C" />
      {tiers.map(([base, apex, hw], i) => (
        <g key={i}>
          <path d={`M${n(x)} ${n(apex)} L${n(x - hw)} ${n(base)} L${n(x)} ${n(base)} Z`} fill="#2F7D55" />
          <path d={`M${n(x)} ${n(apex)} L${n(x + hw)} ${n(base)} L${n(x)} ${n(base)} Z`} fill="#1D5A3C" />
          <path
            d={`M${n(x - hw + 1)} ${n(base - 0.5)} Q${n(x - hw / 2)} ${n(base + 2.2 * s)} ${n(x)} ${n(base - 0.4)} Q${n(x + hw / 2)} ${n(base + 2.2 * s)} ${n(x + hw - 1)} ${n(base - 0.5)}`}
            fill="none"
            stroke="#FFF8F0"
            strokeWidth={n(2.2 * s)}
            strokeLinecap="round"
          />
        </g>
      ))}
      <path
        d={`M${n(x)} ${n(ay)} L${n(x - 3.6 * s)} ${n(ay + 6 * s)} Q${n(x)} ${n(ay + 7.5 * s)} ${n(x + 3.6 * s)} ${n(ay + 6 * s)} Z`}
        fill="#FFF8F0"
      />
    </g>
  );
}

function Gift({ x, by, s }: { x: number; by: number; s: number }) {
  const w = 22 * s;
  const h = 16 * s;
  return (
    <g>
      <rect x={n(x - w / 2)} y={n(by - h)} width={n(w)} height={n(h)} rx={1.5} fill="#E1BE66" />
      <rect x={n(x - 1.8 * s)} y={n(by - h)} width={n(3.6 * s)} height={n(h)} fill="#1D5A3C" />
      <rect x={n(x - w / 2)} y={n(by - h - 1.5 * s)} width={n(w)} height={n(2.6 * s)} fill="#FFF8F0" opacity={0.9} />
      <path d={`M${n(x)} ${n(by - h - 1)} c-5 -7 -9 -1 0 0 c9 -1 5 -7 0 0`} fill="none" stroke="#1D5A3C" strokeWidth={n(1.8 * s)} />
    </g>
  );
}

export function Globe({
  id,
  cx = W / 2,
  cy,
  r,
  cut,
  shoulder = SHOULDER,
  headroom = HEADROOM,
  seed = 1,
  scene = true,
  interactive = false,
  snow = "calm",
  wobble = false,
  calmCount = 26,
  className,
}: GlobeProps) {
  const rand = rng(seed);
  const between = (a: number, b: number) => a + (b - a) * rand();
  const cutY = cy + cut;
  const h = Math.sqrt(r * r - cut * cut);
  const sc = r / 150;
  const y0 = cutY + 10;
  const y1 = cutY + shoulder;
  /** Shoulder curve offsets, scaled with the shoulder height. */
  const k = shoulder / SHOULDER;
  const top = Math.max(0, cy - r - headroom);
  const H = y1 + 2 - top;
  const my = cutY;
  const collar = Math.max(10, 15 * sc);
  /** The dome's own box: the glass, its rim stroke and the collar. */
  const dx0 = cx - r - 3;
  const dx1 = cx + r + 3;
  const dy0 = cy - r - 3;
  const dy1 = cutY - 5 + collar + 1;

  const calm = Array.from({ length: calmCount }, () => {
    const d = between(7, 12);
    return {
      x: cx + between(-0.85, 0.85) * r,
      rad: between(1.2, 3) * Math.max(sc, 0.6),
      op: between(0.7, 1),
      dur: d,
      delay: between(0, d),
    };
  });

  const storm: { x: number; y: number; rad: number; op: number; dur: number; delay: number }[] = [];
  const settle: { x: number; y: number; rad: number; d: number; dx: number; dur: number; delay: number }[] = [];
  if (interactive) {
    while (storm.length < 58) {
      const x = cx + between(-1, 1) * r;
      const y = cy + between(-1, 1) * r;
      if ((x - cx) ** 2 + (y - cy) ** 2 < (0.9 * r) ** 2 && y < cutY - 0.1 * r) {
        const d = between(0.7, 1.5);
        storm.push({ x, y, rad: between(1.2, 3.2) * sc, op: between(0.75, 1), dur: d, delay: between(0, d) });
      }
    }
    for (let i = 0; i < 36; i++) {
      const t = between(-0.8, 0.8);
      const surf = my - 0.22 * r * (1 - t * t) - 0.04 * r;
      settle.push({
        x: cx + t * r,
        y: surf + between(-2, 3) * sc,
        rad: between(1.4, 2.6) * sc,
        d: Math.round(between(0.6, 1.5) * r),
        dx: Math.round(between(-20, 20)),
        dur: between(1.6, 3.2),
        delay: between(0, 0.5),
      });
    }
  }

  const arc = (a0: number, a1: number, rr: number) => {
    const p = (a: number) => [cx + rr * Math.cos((a * Math.PI) / 180), cy + rr * Math.sin((a * Math.PI) / 180)];
    const [x0, yy0] = p(a0);
    const [x1, yy1] = p(a1);
    return `M${n(x0)} ${n(yy0)} A${n(rr)} ${n(rr)} 0 0 1 ${n(x1)} ${n(yy1)}`;
  };

  const shoulderEdge = `M14 ${y1 + 2} L14 ${y1} C14 ${n(y1 - 26 * k)} ${n(cx - h - 6)} ${n(y0 + 34 * k)} ${n(cx - h - 6)} ${y0} M${n(cx + h + 6)} ${y0} C${n(cx + h + 6)} ${n(y0 + 34 * k)} 376 ${n(y1 - 26 * k)} 376 ${y1} L376 ${y1 + 2}`;
  const shoulderFill = `M${n(cx - h - 6)} ${y0} C${n(cx - h - 6)} ${n(y0 + 34 * k)} 14 ${n(y1 - 26 * k)} 14 ${y1} L14 ${y1 + 2} L376 ${y1 + 2} L376 ${y1} C376 ${n(y1 - 26 * k)} ${n(cx + h + 6)} ${n(y0 + 34 * k)} ${n(cx + h + 6)} ${y0} Z`;

  return (
    <div className={className ? `globe ${className}` : "globe"} aria-hidden="true" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg className="globe-base" viewBox={`0 ${top} ${W} ${H}`}>
        <defs>
          <linearGradient id={`lq-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1A5E45" />
            <stop offset="1" stopColor="#174F3C" />
          </linearGradient>
        </defs>
        <path d={shoulderFill} fill={`url(#lq-${id})`} />
        <path d={shoulderEdge} fill="none" stroke="#D6B462" strokeWidth={1.6} />
        <path
          d={`M${n(cx - h - 14)} ${n(y0 + 16 * k)} C${n(cx - h - 20)} ${n(y0 + 38 * k)} 40 ${n(y1 - 18 * k)} 40 ${y1 + 30}`}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.09}
          strokeWidth={10}
          strokeLinecap="round"
        />
      </svg>
      {/* The dome and collar on their own, so a page change can grow or shrink them. */}
      <svg
        className="globe-dome"
        viewBox={`${n(dx0)} ${n(dy0)} ${n(dx1 - dx0)} ${n(dy1 - dy0)}`}
        style={{
          left: `${pct(dx0 / W)}%`,
          top: `${pct((dy0 - top) / H)}%`,
          width: `${pct((dx1 - dx0) / W)}%`,
          height: `${pct((dy1 - dy0) / H)}%`,
        }}
      >
      <defs>
        <clipPath id={`dome-${id}`}>
          <path d={`M${n(cx - h)} ${n(cutY)} A${r} ${r} 0 1 1 ${n(cx + h)} ${n(cutY)} Z`} />
        </clipPath>
        <radialGradient id={`in-${id}`} cx={n(cx - 0.3 * r)} cy={n(cy - 0.35 * r)} r={n(r * 1.25)} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#C93352" />
          <stop offset="0.7" stopColor="#A11E39" />
          <stop offset="1" stopColor="#7C1229" />
        </radialGradient>
        <linearGradient id={`br-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3DD9C" />
          <stop offset="0.45" stopColor="#D6B462" />
          <stop offset="1" stopColor="#9C7A2C" />
        </linearGradient>
      </defs>

      <g
        className="wob"
        style={{
          transformOrigin: `${n(cx)}px ${n(cutY)}px`,
          animation: wobble ? "wobble .14s ease-in-out infinite alternate" : "none",
        }}
      >
        <g clipPath={`url(#dome-${id})`}>
          <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill={`url(#in-${id})`} />
          <path
            d={`M${n(cx - r)} ${n(my - 0.04 * r)} C${n(cx - 0.45 * r)} ${n(my - 0.3 * r)} ${n(cx + 0.25 * r)} ${n(my - 0.3 * r)} ${n(cx + r)} ${n(my - 0.08 * r)} L${n(cx + r)} ${my + 4} L${n(cx - r)} ${my + 4} Z`}
            fill="#FFF8F0"
          />
          <path
            d={`M${n(cx - 0.75 * r)} ${n(my - 0.06 * r)} C${n(cx - 0.35 * r)} ${n(my - 0.2 * r)} ${n(cx + 0.15 * r)} ${n(my - 0.14 * r)} ${n(cx + 0.6 * r)} ${n(my - 0.04 * r)}`}
            fill="none"
            stroke="#E9D9CB"
            strokeWidth={n(1.5 * sc)}
            opacity={0.8}
          />
          {scene && (
            <>
              <Pine x={cx - 0.04 * r} by={my - 0.2 * r} s={1.85 * sc} />
              <Pine x={cx - 0.45 * r} by={my - 0.11 * r} s={1.3 * sc} />
              <Pine x={cx + 0.42 * r} by={my - 0.14 * r} s={1.12 * sc} />
              <Gift x={cx + 0.2 * r} by={my - 0.1 * r} s={1.3 * sc} />
            </>
          )}

          <g
            style={
              {
                "--fall": `${n(2 * r + 10)}px`,
                opacity: snow === "calm" ? 1 : 0,
                transition: "opacity .8s ease .6s",
              } as React.CSSProperties
            }
          >
            {calm.map((f, i) => (
              <circle
                key={i}
                className="fall"
                cx={n(f.x)}
                cy={n(cy - r - 8)}
                r={n(f.rad)}
                fill="#FFF8F0"
                fillOpacity={n(f.op)}
                style={{ animationDuration: `${f.dur.toFixed(2)}s`, animationDelay: `-${f.delay.toFixed(2)}s` }}
              />
            ))}
          </g>

          {interactive && (
            <g style={{ opacity: snow === "storm" ? 1 : 0, transition: "opacity .9s ease" }}>
              {storm.map((f, i) => (
                <circle
                  key={i}
                  className="swirl"
                  cx={n(f.x)}
                  cy={n(f.y)}
                  r={n(f.rad)}
                  fill="#FFF8F0"
                  fillOpacity={n(f.op)}
                  style={{
                    animationDuration: `${f.dur.toFixed(2)}s`,
                    animationDelay: `-${f.delay.toFixed(2)}s`,
                    animationDirection: i % 2 ? "reverse" : "normal",
                  }}
                />
              ))}
            </g>
          )}

          {interactive && snow === "settled" && (
            <g>
              {settle.map((f, i) => (
                <circle
                  key={i}
                  className="settle"
                  cx={n(f.x)}
                  cy={n(f.y)}
                  r={n(f.rad)}
                  fill="#FFF8F0"
                  style={
                    {
                      "--d": `${f.d}px`,
                      "--dx": `${f.dx}px`,
                      animationDuration: `${f.dur.toFixed(2)}s`,
                      animationDelay: `${f.delay.toFixed(2)}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </g>
          )}

          <circle cx={cx} cy={cy} r={n(r - 4 * sc)} fill="none" stroke="#4E0816" strokeOpacity={0.35} strokeWidth={n(14 * sc)} />
        </g>

        <path
          d={`M${n(cx - h)} ${n(cutY)} A${r} ${r} 0 1 1 ${n(cx + h)} ${n(cutY)}`}
          fill="none"
          stroke="#FFE9EC"
          strokeOpacity={0.6}
          strokeWidth={n(Math.max(1.6, 2.2 * sc))}
        />
        <path d={arc(195, 248, 0.84 * r)} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={n(0.055 * r)} strokeLinecap="round" />
        <path d={arc(256, 268, 0.84 * r)} fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={n(0.04 * r)} strokeLinecap="round" />
        <path d={arc(-28, 8, 0.9 * r)} fill="none" stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={n(0.03 * r)} strokeLinecap="round" />
      </g>

      <rect
        x={n(cx - h - 9)}
        y={n(cutY - 5)}
        width={n(2 * h + 18)}
        height={n(collar)}
        rx={5}
        fill={`url(#br-${id})`}
        stroke="#7A5A1C"
        strokeWidth={0.8}
      />
      <path d={`M${n(cx - h - 6)} ${n(cutY - 2.5)} H${n(cx + h + 6)}`} stroke="#FFF4D0" strokeOpacity={0.8} strokeWidth={1} />
      </svg>
    </div>
  );
}

/**
 * The page's globe at one of its two sizes. CSS picks the drawing for the
 * screen's height: the regular one, the short-screen one under 740px, and on
 * the PIN page (`.screen.compact`) the low-shouldered crest under 860px.
 *
 * Named for view transitions: going between pages, or between sizes on one
 * page, the dome grows or shrinks in place instead of jumping. A size change
 * on one page animates only in a transition tagged with `GLOBE_MOVES`, so
 * ordinary updates (checking a PIN, saving a list) never wait on an animation.
 */
export function FitGlobe({
  size,
  id,
  ...rest
}: Omit<GlobeProps, keyof GlobeShape | "className"> & { size: GlobeSize }) {
  const stage = size === "stage";
  return (
    <ViewTransition name="globe" share="auto" update={ONLY_GLOBE_MOVES} default="none">
      <div className="globe-set">
        <Globe {...rest} {...(stage ? GLOBE.stage : GLOBE.crest)} id={id} className="for-tall" />
        {!stage && <Globe {...rest} {...GLOBE.crestMid} id={`${id}-mid`} className="for-mid" />}
        <Globe {...rest} {...(stage ? GLOBE.stageShort : GLOBE.crestShort)} id={`${id}-short`} className="for-short" />
      </div>
    </ViewTransition>
  );
}
