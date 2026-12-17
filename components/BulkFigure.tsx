import type { FigureStyle } from "@/lib/figure";

/**
 * Bubbly, gooey two-tone cartoon lifter.
 *
 * The body is built from lots of overlapping circles ("bubbles"). A "goo" SVG
 * filter (blur + alpha threshold) melts them into one soft, flowing blob.
 * Outline = the same bubbles a bit bigger in the ink color, drawn underneath.
 *
 * Exaggerated on purpose:
 *  - height stretches the whole figure (lineups are to scale, but dramatized)
 *  - BMI ("mass") inflates pecs, balloon biceps, thighs and belly
 * Only two colors are ever used: style.a (body) and style.b (ink).
 */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Bubble = { x: number; y: number; r: number; ry?: number };
type Key = { x: number; y: number; r: number };

/** String of bubbles between key points, radius blending smoothly. */
function chain(keys: Key[], per = 4): Bubble[] {
  const out: Bubble[] = [];
  for (let i = 0; i < keys.length - 1; i++) {
    const p = keys[i];
    const q = keys[i + 1];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      // ease the radius so joints pinch a little and muscles puff out
      out.push({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), r: lerp(p.r, q.r, t) });
    }
  }
  out.push(keys[keys.length - 1]);
  return out;
}

const INK = 4.5;

export default function BulkFigure({
  style,
  weightKg,
  heightCm,
  size = 220,
  crown = false,
  animate = true,
  title,
}: {
  style: FigureStyle;
  weightKg: number | null;
  heightCm: number | null;
  size?: number; // rendered pixel height
  crown?: boolean;
  animate?: boolean;
  title?: string;
}) {
  const { a, b } = style;
  const h = clamp(heightCm ?? 175, 145, 210);
  const w = weightKg ?? 22 * (h / 100) ** 2;
  const bmi = w / (h / 100) ** 2;
  const m = clamp((bmi - 18) / (30 - 18), 0, 1); // 0 = noodle, 1 = balloon tank
  const hf = clamp(1 + ((h - 175) / 175) * 1.8, 0.78, 1.22); // exaggerated height

  // ---------- body bubbles ----------
  const sw = 22 + 24 * m; // shoulder x
  const pecR = 17 + 17 * m;
  const belly = m > 0.6 ? (m - 0.6) * 30 : 0;
  // head is its own blob (drawn on top) so it stays round with a neck pinch
  const headB: Bubble[] = [
    { x: 0, y: 36, r: 38 }, // BIG head
    { x: -36, y: 42, r: 10 }, // ears
    { x: 36, y: 42, r: 10 },
  ];
  const bodyB: Bubble[] = [
    { x: 0, y: 80, r: 10 + 9 * m }, // neck
    { x: -(7 + 12 * m), y: 104, r: pecR }, // pecs
    { x: 7 + 12 * m, y: 104, r: pecR },
    { x: 0, y: 136 + belly * 0.3, r: 16 + 14 * m + belly }, // belly
    { x: 0, y: 166, r: 19 + 15 * m, ry: 15 + 6 * m }, // hips
  ];

  // arms
  const flex = style.pose === "flex";
  const arm = (s: -1 | 1): Key[] => {
    const pose = style.pose === "wave" ? (s === 1 ? "wave" : "relaxed") : style.pose;
    const sh = { x: s * sw, y: 92, r: 11 + 13 * m };
    const bic = 9 + 17 * m + (flex ? 5 : 0);
    const fore = 7 + 10 * m;
    const hand = 10 + 5 * m;
    switch (pose) {
      case "flex": {
        const ex = Math.max(sw + 40 + 12 * m, 74); // fists must clear the big head
        const el = { x: s * ex, y: 100, r: 6 + 5 * m };
        return [sh, { x: s * (sw + 20 + 6 * m), y: 90 - bic * 0.35, r: bic }, el, { x: s * (ex + 2), y: 76, r: fore }, { x: s * (ex - 2), y: 52, r: hand }];
      }
      case "hips": {
        const el = { x: s * (sw + 28 + 8 * m), y: 128, r: 6 + 5 * m };
        return [sh, { x: s * (sw + 16 + 4 * m), y: 110, r: bic }, el, { x: s * (sw + 12 + 4 * m), y: 146, r: fore }, { x: s * (sw - 4), y: 158, r: hand }];
      }
      case "wave": {
        const ex = Math.max(sw + 28, 66);
        const el = { x: s * ex, y: 74, r: 6 + 5 * m };
        return [sh, { x: s * (sw + 14), y: 82, r: bic }, el, { x: s * (ex + 8), y: 52, r: fore }, { x: s * (ex + 14), y: 28, r: hand }];
      }
      default: {
        const out = sw + 14 + 14 * m; // keep arms off the torso so they read as arms
        const el = { x: s * (out + 8), y: 134, r: 6 + 5 * m };
        return [sh, { x: s * (out + 2), y: 112, r: bic }, el, { x: s * (out + 12), y: 156, r: fore }, { x: s * (out + 14), y: 178, r: hand }];
      }
    }
  };
  const L = arm(-1);
  const R = arm(1);
  const handR = R[R.length - 1];

  // legs
  const leg = (s: -1 | 1): Key[] => [
    { x: s * (11 + 9 * m), y: 178, r: 14 + 13 * m }, // thigh
    { x: s * (17 + 12 * m), y: 222, r: 9 + 8 * m }, // knee
    { x: s * (17 + 12 * m), y: 250, r: 10 + 9 * m }, // calf
    { x: s * (17 + 12 * m), y: 280, r: 8 + 5 * m }, // ankle
  ];
  const feet: Bubble[] = [-1, 1].map((s) => ({ x: s * (24 + 13 * m), y: 292, r: 17 + 5 * m, ry: 10 }));

  const allBody: Bubble[] = [...bodyB, ...chain(L), ...chain(R), ...chain(leg(-1)), ...chain(leg(1)), ...feet];

  // shorts (ink, melted on top of the body)
  const shorts: Bubble[] = [
    { x: 0, y: 168, r: 22 + 16 * m, ry: 15 + 6 * m },
    { x: -(12 + 9 * m), y: 186, r: 16 + 12 * m },
    { x: 12 + 9 * m, y: 186, r: 16 + 12 * m },
  ];

  const tallHat = style.head === "mohawk" || style.head === "beanie" || style.head === "cap";

  return (
    <svg
      viewBox="-130 -75 260 380"
      height={size}
      width={(size * 260) / 380}
      className={`bulk-figure ${animate ? "fig-anim" : ""} pose-${style.pose}`}
      role="img"
      aria-label={title ?? "Lifter figure"}
    >
      {title && <title>{title}</title>}
      <defs>
        <filter id="goo" filterUnits="userSpaceOnUse" x="-200" y="-200" width="400" height="600">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
        </filter>
      </defs>
      {animate && (
        <g className="fig-bubbles">
          {[
            [-78, 160, 10],
            [86, 130, 7],
            [-66, 70, 6],
            [74, 210, 8],
          ].map(([x, y, r], i) => (
            <g key={i} className={`fig-bubble fb${i}`}>
              <circle cx={x} cy={y} r={r} fill={a} stroke={b} strokeWidth={2} />
              <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill={b} />
            </g>
          ))}
        </g>
      )}
      <g transform={`translate(0 300) scale(${hf}) translate(0 -300)`}>
        <g className="fig-body">

          {/* outline: every bubble a bit bigger, in ink */}
          <g filter="url(#goo)">
            {allBody.map((c, i) => (
              <ellipse key={i} cx={c.x} cy={c.y} rx={c.r + INK} ry={(c.ry ?? c.r) + INK} fill={b} />
            ))}
          </g>
          {/* body */}
          <g filter="url(#goo)">
            {allBody.map((c, i) => (
              <ellipse key={i} cx={c.x} cy={c.y} rx={c.r} ry={c.ry ?? c.r} fill={a} />
            ))}
          </g>
          {/* shorts */}
          <g filter="url(#goo)">
            {shorts.map((c, i) => (
              <ellipse key={i} cx={c.x} cy={c.y} rx={c.r} ry={c.ry ?? c.r} fill={b} />
            ))}
          </g>
          {/* squiggle details: one soft line under the pecs, belly button */}
          <path
            d={`M${-(7 + 12 * m) - pecR * 0.75},${104 + pecR * 0.55} Q${-(7 + 12 * m)},${104 + pecR * 1.05} 0,${104 + pecR * 0.45} Q${7 + 12 * m},${104 + pecR * 1.05} ${7 + 12 * m + pecR * 0.75},${104 + pecR * 0.55}`}
            stroke={b}
            strokeWidth={3.2}
            fill="none"
            strokeLinecap="round"
          />
          <ellipse cx={0} cy={140 + belly * 0.5} rx={2.6} ry={3.4} fill={b} />
          {flex && (
            <>
              {[L, R].map((k, i) => (
                <path
                  key={i}
                  d={`M${k[1].x - k[1].r * 0.45},${k[1].y - k[1].r * 0.15} q${k[1].r * 0.45},${-k[1].r * 0.4} ${k[1].r * 0.9},0`}
                  stroke={b}
                  strokeWidth={2.6}
                  fill="none"
                  strokeLinecap="round"
                />
              ))}
            </>
          )}

          {/* held item, in front of the hand */}
          <HeldItem item={style.item} x={handR.x} y={handR.y} a={a} b={b} upright={style.pose === "flex" || style.pose === "wave"} />

          {/* the head blob */}
          <g filter="url(#goo)">
            {headB.map((c, i) => (
              <ellipse key={i} cx={c.x} cy={c.y} rx={c.r + INK} ry={c.r + INK} fill={b} />
            ))}
          </g>
          <g filter="url(#goo)">
            {headB.map((c, i) => (
              <ellipse key={i} cx={c.x} cy={c.y} rx={c.r} ry={c.r} fill={a} />
            ))}
          </g>
          {/* face, hair and crown scaled up with the big head */}
          <g transform="translate(0 36) scale(1.22) translate(0 -38)">
            <Face face={style.face} a={a} b={b} />
            <Hair head={style.head} a={a} b={b} />
            {crown && <Crown a={a} b={b} lift={tallHat ? 26 : 0} />}
          </g>
        </g>
      </g>
    </svg>
  );
}

function Face({ face, a, b }: { face: FigureStyle["face"]; a: string; b: string }) {
  const eye = (x: number, rx = 5.5, ry = 7.5) => (
    <g key={x}>
      <ellipse cx={x} cy={38} rx={rx} ry={ry} fill={b} />
      <circle cx={x + 1.8} cy={35} r={2.1} fill={a} />
    </g>
  );
  const eyes = [eye(-11), eye(11)];
  const line = { stroke: b, strokeWidth: 3.5, strokeLinecap: "round" as const, fill: "none" };
  switch (face) {
    case "grin":
      return (
        <>
          {eyes}
          <path d="M-13,49 Q0,49 13,49 Q12,66 0,66 Q-12,66 -13,49 Z" fill={b} />
          <path d="M-9,50.5 Q0,51 9,50.5 Q8,55 0,55 Q-8,55 -9,50.5 Z" fill={a} />
        </>
      );
    case "focused":
      return (
        <>
          {eyes}
          <path d="M-19,24 Q-12,22 -4,28 M19,24 Q12,22 4,28" {...line} strokeWidth={4.5} />
          <path d="M-6,56 Q0,53 6,56" {...line} />
        </>
      );
    case "shades":
      return (
        <>
          <ellipse cx={-11} cy={38} rx={11} ry={8.5} fill={b} />
          <ellipse cx={11} cy={38} rx={11} ry={8.5} fill={b} />
          <path d="M-2,36 Q0,33 2,36" {...line} strokeWidth={4} />
          <path d="M-16,35 q4,-4 8,-3 M6,35 q4,-4 8,-3" stroke={a} strokeWidth={2.2} strokeLinecap="round" fill="none" />
          <path d="M-6,56 Q4,61 11,52" {...line} />
        </>
      );
    case "roar":
      return (
        <>
          <path d="M-20,25 Q-12,26 -4,32 M20,25 Q12,26 4,32" {...line} strokeWidth={4.5} />
          {eye(-11, 5, 6)}
          {eye(11, 5, 6)}
          <ellipse cx={0} cy={58} rx={11} ry={10} fill={b} />
          <path d="M-7,50.5 L-4,55 L-1,50.5 M1,50.5 L4,55 L7,50.5" stroke={a} strokeWidth={2.2} strokeLinejoin="round" fill="none" />
        </>
      );
    case "derp":
      return (
        <>
          {eye(-12, 7.5, 9.5)}
          {eye(11, 4, 5)}
          <path d="M-10,52 Q0,60 10,50" {...line} />
          <path d="M1,55 q2,10 8,9 q5,-1 3,-11" fill={a} stroke={b} strokeWidth={3} strokeLinejoin="round" />
        </>
      );
    default:
      return (
        <>
          {eyes}
          <path d="M-11,51 Q0,62 11,51" {...line} />
        </>
      );
  }
}

/** Hair & hats are bubble clusters too, melted with the goo filter. */
function Hair({ head, a, b }: { head: FigureStyle["head"]; a: string; b: string }) {
  const arc = (rad: number, from: number, to: number, n: number, r: number, cy = 40): Bubble[] =>
    Array.from({ length: n }, (_, i) => {
      const ang = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
      return { x: Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad, r };
    });
  const goo = (bs: Bubble[]) => (
    <g filter="url(#goo)">
      {bs.map((c, i) => (
        <ellipse key={i} cx={c.x} cy={c.y} rx={c.r} ry={c.ry ?? c.r} fill={b} />
      ))}
    </g>
  );

  switch (head) {
    case "buzz":
      return goo([...arc(27, -150, -30, 9, 7, 36), { x: 0, y: 14, r: 11 }]);
    case "long":
      return goo([
        ...arc(29, -170, -10, 11, 11),
        { x: 0, y: 12, r: 15 },
        ...[0, 1, 2, 3, 4].flatMap((i) => [
          { x: -33 - i, y: 44 + i * 10, r: 10 - i },
          { x: 33 + i, y: 44 + i * 10, r: 10 - i },
        ]),
      ]);
    case "mohawk":
      return goo([
        ...arc(26, -120, -60, 3, 9),
        ...[0, 1, 2, 3].map((i) => ({ x: [0, -5, 4, -2][i], y: 6 - i * 12, r: 14 - i * 1.2 })),
      ]);
    case "bald":
      return null;
    case "cap":
      return (
        <>
          {goo([...arc(28, -175, -5, 11, 11, 38), { x: 0, y: 18, r: 20 }, { x: 0, y: -4, r: 5 }])}
          <g filter="url(#goo)">
            <ellipse cx={30} cy={28} rx={24} ry={8} fill={b} />
          </g>
          <path d="M-10,10 q10,-6 20,0" stroke={a} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      );
    case "headband":
      return (
        <>
          {goo([...arc(28, -150, -30, 7, 8), { x: 0, y: 14, r: 11 }])}
          {goo([
            { x: 0, y: 26, r: 32, ry: 7 },
            { x: 34, y: 20, r: 7 },
            { x: 42, y: 30, r: 6 },
            { x: 40, y: 14, r: 5 },
          ])}
          <path d="M-26,26 Q0,29 26,26" stroke={a} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </>
      );
    case "beanie":
      return (
        <>
          {goo([...arc(29, -175, -5, 11, 12, 38), { x: 0, y: 16, r: 22 }, { x: 0, y: -16, r: 12 }])}
          {goo([{ x: 0, y: 28, r: 33, ry: 8 }])}
          <path d="M-22,27 h44" stroke={a} strokeWidth={2.2} strokeLinecap="round" strokeDasharray="0.1 7" />
        </>
      );
    default: // short: a fluffy cloud of bubbles
      return goo([...arc(28, -160, -20, 9, 10, 36), { x: 0, y: 8, r: 14 }, { x: -15, y: 10, r: 10 }, { x: 16, y: 8, r: 11 }]);
  }
}

function Crown({ a, b, lift }: { a: string; b: string; lift: number }) {
  const y = 2 - lift; // base of the crown, just above the head
  const tips: [number, number][] = [
    [-20, y - 22],
    [0, y - 30],
    [20, y - 22],
  ];
  return (
    <g className="fig-crown">
      <path
        d={`M-19,${y} L-21,${y - 20} L-9,${y - 9} L0,${y - 27} L9,${y - 9} L21,${y - 20} L19,${y} Q0,${y + 5} -19,${y} Z`}
        fill={a}
        stroke={b}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      {tips.map(([x, ty]) => (
        <circle key={x} cx={x} cy={ty} r={5} fill={a} stroke={b} strokeWidth={3.5} />
      ))}
      <circle cx={0} cy={y - 7} r={4} fill={b} />
    </g>
  );
}

function HeldItem({
  item,
  x,
  y,
  a,
  b,
  upright,
}: {
  item: FigureStyle["item"];
  x: number;
  y: number;
  a: string;
  b: string;
  upright: boolean;
}) {
  switch (item) {
    case "dumbbell":
      return (
        <g transform={upright ? `rotate(90 ${x} ${y})` : undefined}>
          <path d={`M${x - 26},${y} L${x + 26},${y}`} stroke={b} strokeWidth={8} strokeLinecap="round" />
          <g filter="url(#goo)">
            {[-1, 1].map((s) => (
              <g key={s}>
                <circle cx={x + s * 30} cy={y} r={15} fill={b} />
                <circle cx={x + s * 22} cy={y} r={11} fill={b} />
              </g>
            ))}
          </g>
          <path d={`M${x - 34},${y - 6} q4,-5 8,-4 M${x + 26},${y - 6} q4,-5 8,-4`} stroke={a} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </g>
      );
    case "shake":
      return (
        <g>
          <rect x={x - 11} y={y - 46} width={22} height={42} rx={10} fill={b} />
          <rect x={x - 12} y={y - 54} width={24} height={13} rx={6} fill={a} stroke={b} strokeWidth={3.5} />
          <circle cx={x} cy={y - 26} r={6} fill={a} />
          <circle cx={x} cy={y - 58} r={3.5} fill={b} />
        </g>
      );
    case "drumstick":
      return (
        <g>
          <path d={`M${x},${y} L${x + 10},${y - 16}`} stroke={b} strokeWidth={7} strokeLinecap="round" />
          <circle cx={x - 3} cy={y + 5} r={5} fill={b} />
          <circle cx={x + 3} cy={y + 7} r={5} fill={b} />
          <g filter="url(#goo)">
            <ellipse cx={x + 18} cy={y - 32} rx={15} ry={19} transform={`rotate(28 ${x + 18} ${y - 32})`} fill={b} />
            <circle cx={x + 10} cy={y - 18} r={8} fill={b} />
          </g>
          <path d={`M${x + 12},${y - 40} q6,-7 13,-2`} stroke={a} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        </g>
      );
    case "trophy":
      return (
        <g>
          <g filter="url(#goo)">
            <ellipse cx={x} cy={y - 36} rx={17} ry={15} fill={b} />
            <rect x={x - 17} y={y - 50} width={34} height={12} rx={4} fill={b} />
            <circle cx={x} cy={y - 18} r={5} fill={b} />
            <ellipse cx={x} cy={y - 8} rx={13} ry={6} fill={b} />
          </g>
          <circle cx={x - 20} cy={y - 40} r={7} stroke={b} strokeWidth={4.5} fill="none" />
          <circle cx={x + 20} cy={y - 40} r={7} stroke={b} strokeWidth={4.5} fill="none" />
          <path d={`M${x - 6},${y - 38} l4,4 l8,-9`} stroke={a} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      );
    default:
      return null;
  }
}
