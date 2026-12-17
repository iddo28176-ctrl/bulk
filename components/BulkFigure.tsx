import type { FigureStyle } from "@/lib/figure";
import { isCustom, type Drawing, type Parts } from "@/lib/creations-shared";
import {
  anchorTransform,
  bodyFor,
  flexAmount,
  headTransform,
  HEAD_SPACE,
  POSE_PRESETS,
  rigFor,
  rootTransform,
  upperTransform,
  type Pose,
} from "@/lib/rig";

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
  parts,
  pose: poseOverride,
  omit,
}: {
  style: FigureStyle;
  weightKg: number | null;
  heightCm: number | null;
  size?: number; // rendered pixel height
  crown?: boolean;
  animate?: boolean;
  title?: string;
  parts?: Parts; // custom creations the figure wears
  pose?: Pose; // overrides the style's pose (animations, pose editor)
  omit?: string; // a slot to leave empty (the drawing editor draws there)
}) {
  const { a, b } = style;
  const body = bodyFor(style.body, weightKg, heightCm);
  const { m, sw, pecR, pecX, belly, waistR, hipRx, hipRy, thighX } = body;

  // ---------- pose & skeleton ----------
  const posePart = isCustom(style.pose) ? parts?.pose : undefined;
  const pose: Pose =
    poseOverride ??
    (posePart?.kind === "pose"
      ? posePart.data
      : posePart?.kind === "anim"
        ? posePart.data.frames[0]
        : POSE_PRESETS[(style.pose in POSE_PRESETS ? style.pose : "relaxed") as keyof typeof POSE_PRESETS]);
  const rig = rigFor(body, pose);

  /** The custom drawing worn in a slot (if the slot holds one and it resolved). */
  const drawn = (slot: keyof Parts) => {
    if (omit === slot) return undefined;
    const v = style[slot as keyof FigureStyle] as string;
    const p = isCustom(v) ? parts?.[slot] : undefined;
    return p && p.kind !== "pose" && p.kind !== "anim" ? (p.data as Drawing) : undefined;
  };
  const slotIsCustom = (slot: keyof FigureStyle) => isCustom(style[slot] as string) || omit === slot;
  const cHead = drawn("head");
  const cExtra = drawn("extra");
  const cFace = drawn("face");
  const cItem = drawn("item");
  const cTail = drawn("tail");
  const cTop = drawn("top");
  const cBottom = drawn("bottom");
  const cSticker = drawn("sticker");

  // head is its own blob (drawn on top) so it stays round with a neck pinch
  const headB: Bubble[] = [
    { x: 0, y: 36, r: 38 }, // BIG head
    { x: -36, y: 42, r: 10 }, // ears
    { x: 36, y: 42, r: 10 },
  ];
  const torsoB: Bubble[] = [
    { x: 0, y: 80, r: body.neckR }, // neck
    { x: -pecX, y: 104, r: pecR }, // chest
    { x: pecX, y: 104, r: pecR },
    { x: 0, y: 136 + belly * 0.3, r: waistR }, // belly / waist
  ];
  const hipsB: Bubble[] = [{ x: 0, y: 166, r: hipRx, ry: hipRy }];

  // arms from the skeleton; the bicep puffs up toward the fold as the elbow bends
  const arm = (s: 1 | -1) => {
    const S = s === 1 ? rig.sR : rig.sL;
    const E = s === 1 ? rig.eR : rig.eL;
    const H = s === 1 ? rig.hR : rig.hL;
    const a1 = s === 1 ? pose.ra1 : pose.la1;
    const a2 = s === 1 ? pose.ra2 : pose.la2;
    const fx = flexAmount(a1, a2);
    const bic = body.bicR + 5 * fx;
    const ux = (E.x - S.x) / body.upperArm;
    const uy = (E.y - S.y) / body.upperArm;
    const fdx = (H.x - E.x) / body.foreArm;
    const fdy = (H.y - E.y) / body.foreArm;
    const dot = fdx * ux + fdy * uy;
    let px = fdx - dot * ux;
    let py = fdy - dot * uy;
    const pl = Math.hypot(px, py) || 1;
    px /= pl;
    py /= pl;
    const off = bic * 0.38 * fx;
    const keys: Key[] = [
      { x: S.x, y: S.y, r: body.shoulderR },
      { x: (S.x + E.x) / 2 + px * off, y: (S.y + E.y) / 2 + py * off, r: bic },
      { x: E.x, y: E.y, r: body.elbowR },
      { x: lerp(E.x, H.x, 0.5), y: lerp(E.y, H.y, 0.5), r: body.foreR },
      { x: H.x, y: H.y, r: body.handR },
    ];
    return { keys, fx };
  };
  const armR = arm(1);
  const armL = arm(-1);
  const L = armL.keys;
  const R = armR.keys;

  const leg = (s: 1 | -1): Key[] => {
    const hip = s === 1 ? rig.hipR : rig.hipL;
    const k = s === 1 ? rig.kR : rig.kL;
    const an = s === 1 ? rig.aR : rig.aL;
    return [
      { x: hip.x, y: hip.y, r: body.thighR },
      { x: k.x, y: k.y, r: body.kneeR },
      { x: lerp(k.x, an.x, 0.45), y: lerp(k.y, an.y, 0.45), r: body.calfR },
      { x: an.x, y: an.y, r: body.ankleR },
    ];
  };
  const legChains = [...chain(leg(-1)), ...chain(leg(1))];
  const feet: Bubble[] = [
    { x: rig.aL.x - 7, y: rig.aL.y + 12, r: body.footR, ry: 10 },
    { x: rig.aR.x + 7, y: rig.aR.y + 12, r: body.footR, ry: 10 },
  ];

  const upperB: Bubble[] = [...torsoB, ...chain(L), ...chain(R)];
  const lowerB: Bubble[] = [...hipsB, ...legChains, ...feet];

  // ---------- preset clothes (ink, melted on top of the body) ----------
  const hipW = hipRx + 3;
  const shorts: Bubble[] = [
    { x: 0, y: 168, r: hipW, ry: hipRy },
    { x: -(thighX + 1), y: 186, r: 16 + 12 * m },
    { x: thighX + 1, y: 186, r: 16 + 12 * m },
  ];
  let bottomB: Bubble[] = shorts;
  if (style.bottom === "leggings") {
    bottomB = [...shorts, ...legChains.filter((c) => c.y < rig.aR.y + 4 && c.y < rig.aL.y + 4).map((c) => ({ ...c, r: c.r + 0.5 }))];
  } else if (style.bottom === "skirt") {
    const hem = hipW + 12;
    bottomB = [
      { x: 0, y: 164, r: hipW, ry: hipRy },
      ...[-1, -0.5, 0, 0.5, 1].map((t) => ({ x: t * hem * 0.8, y: 190, r: 13 + 4 * m })),
      { x: 0, y: 180, r: hipW + 4, ry: hipRy },
    ];
  }
  if (slotIsCustom("bottom")) bottomB = [];

  const chestTop: Bubble[] = [
    { x: -pecX, y: 104, r: pecR + 1 },
    { x: pecX, y: 104, r: pecR + 1 },
  ];
  const torsoTop: Bubble[] = [...chestTop, { x: 0, y: 132, r: waistR + 2 }, { x: 0, y: 150, r: waistR + 1, ry: 12 }];
  const presetTop = slotIsCustom("top") ? "none" : style.top;
  let topB: Bubble[] = [];
  if (presetTop === "sportsbra") topB = [...chestTop, { x: 0, y: 118, r: sw * 0.85, ry: 7 }];
  else if (presetTop === "tank") topB = torsoTop;
  else if (presetTop === "tee") {
    const sleeves = [L, R].flatMap((k) => [
      { x: k[0].x, y: k[0].y, r: k[0].r + 2 },
      { x: lerp(k[0].x, k[1].x, 0.45), y: lerp(k[0].y, k[1].y, 0.45), r: lerp(k[0].r, k[1].r, 0.45) + 2 },
    ]);
    topB = [...torsoTop, ...sleeves, { x: 0, y: 88, r: sw * 0.7, ry: 10 }];
  }
  const showChestLine = presetTop === "none" && !cTop;
  const showNavel = (presetTop === "none" || presetTop === "sportsbra") && !cTop;

  const tallHat =
    !!cHead || !!cExtra || ["mohawk", "beanie", "cap", "bun", "afro"].includes(style.head) || ["partyhat", "bunnyears", "antennae", "catears", "horns"].includes(style.extra);
  const up = upperTransform(pose);
  const headT = headTransform(pose);
  const at = (anchor: string) => anchorTransform(anchor, body, rig, pose);
  const stickerAnchor = cSticker?.anchor ?? "chest";
  const stickerBehind = !!cSticker && (cSticker.behind || stickerAnchor === "back");
  const itemUpright = rig.hR.y < rig.eR.y - 10;

  const bubbles = (bs: Bubble[], fill: string, grow = 0) =>
    bs.map((c, i) => <ellipse key={i} cx={c.x} cy={c.y} rx={c.r + grow} ry={(c.ry ?? c.r) + grow} fill={fill} />);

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
      <FigureDefs />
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
      <g transform={rootTransform(body, rig)}>
        <g className="fig-body">
          {/* behind the body: tails and back stickers */}
          {cTail ? (
            <g transform={at("hips")}>
              <DrawingG d={cTail} a={a} b={b} />
            </g>
          ) : (
            !slotIsCustom("tail") && <Tail tail={style.tail} a={a} b={b} hipX={hipRx} />
          )}
          {cSticker && stickerBehind && (
            <g transform={at(stickerAnchor)}>
              <DrawingG d={cSticker} a={a} b={b} />
            </g>
          )}

          {/* outline: every bubble a bit bigger, in ink */}
          <g filter="url(#goo)">
            {bubbles(lowerB, b, INK)}
            <g transform={up}>{bubbles(upperB, b, INK)}</g>
          </g>
          {/* body */}
          <g filter="url(#goo)">
            {bubbles(lowerB, a)}
            <g transform={up}>{bubbles(upperB, a)}</g>
          </g>

          {/* bottoms */}
          {bottomB.length > 0 && <g filter="url(#goo)">{bubbles(bottomB, b)}</g>}
          {!slotIsCustom("bottom") && <BottomDetail bottom={style.bottom} a={a} hipW={hipW} thighX={thighX} m={m} />}
          {cBottom && (
            <g transform={at("hips")}>
              <DrawingG d={cBottom} a={a} b={b} />
            </g>
          )}

          <g transform={up}>
            {/* top */}
            {topB.length > 0 && <g filter="url(#goo)">{bubbles(topB, b)}</g>}
            {presetTop === "sportsbra" && (
              <path
                d={`M${-sw * 0.62},94 L${-pecX * 0.6},${104 - pecR * 0.6} M${sw * 0.62},94 L${pecX * 0.6},${104 - pecR * 0.6}`}
                stroke={b}
                strokeWidth={5}
                strokeLinecap="round"
              />
            )}
            {presetTop !== "none" && (
              <path
                d={presetTop === "sportsbra" ? `M${-sw * 0.6},119 Q0,123 ${sw * 0.6},119` : `M${-waistR * 0.8},156 Q0,160 ${waistR * 0.8},156`}
                stroke={a}
                strokeWidth={2.4}
                fill="none"
                strokeLinecap="round"
              />
            )}
            {presetTop === "tee" && <path d="M-9,86 Q0,94 9,86" stroke={a} strokeWidth={2.4} fill="none" strokeLinecap="round" />}
            {showChestLine && (
              <path
                d={`M${-pecX - pecR * 0.75},${104 + pecR * 0.55} Q${-pecX},${104 + pecR * 1.05} 0,${104 + pecR * 0.45} Q${pecX},${104 + pecR * 1.05} ${pecX + pecR * 0.75},${104 + pecR * 0.55}`}
                stroke={b}
                strokeWidth={3.2}
                fill="none"
                strokeLinecap="round"
              />
            )}
            {showNavel && <ellipse cx={0} cy={140 + belly * 0.5} rx={2.6} ry={3.4} fill={b} />}
            {[armL, armR].map(
              ({ keys: k, fx }, i) =>
                fx > 0.5 && (
                  <path
                    key={i}
                    d={`M${k[1].x - k[1].r * 0.45},${k[1].y - k[1].r * 0.15} q${k[1].r * 0.45},${-k[1].r * 0.4} ${k[1].r * 0.9},0`}
                    stroke={b}
                    strokeWidth={2.6}
                    fill="none"
                    strokeLinecap="round"
                  />
                ),
            )}
          </g>
          {cTop && (
            <g transform={at("chest")}>
              <DrawingG d={cTop} a={a} b={b} />
            </g>
          )}

          {/* held item, in front of the hand */}
          {cItem ? (
            <g transform={at("rhand")}>
              <DrawingG d={cItem} a={a} b={b} />
            </g>
          ) : (
            !slotIsCustom("item") && (
              <g transform={up}>
                <HeldItem item={style.item} x={rig.hR.x} y={rig.hR.y} a={a} b={b} upright={itemUpright} />
              </g>
            )
          )}

          {/* ears / horns / antennae poke out from behind the head */}
          {!slotIsCustom("extra") && (
            <g transform={`${headT} ${HEAD_SPACE}`}>
              <Extra extra={style.extra} a={a} b={b} behind />
            </g>
          )}
          {/* the head blob */}
          <g transform={headT}>
            <g filter="url(#goo)">{bubbles(headB, b, INK)}</g>
            <g filter="url(#goo)">{bubbles(headB, a)}</g>
            {/* face, hair and crown scaled up with the big head */}
            <g transform={HEAD_SPACE}>
              {!slotIsCustom("face") && <Face face={style.face} a={a} b={b} lashes={style.lashes === "yes"} />}
              {!slotIsCustom("head") && <Hair head={style.head} a={a} b={b} />}
              {!slotIsCustom("extra") && <Extra extra={style.extra} a={a} b={b} />}
            </g>
          </g>
          {cFace && (
            <g transform={at("head")}>
              <DrawingG d={cFace} a={a} b={b} />
            </g>
          )}
          {cHead && (
            <g transform={at("head")}>
              <DrawingG d={cHead} a={a} b={b} />
            </g>
          )}
          {cExtra && (
            <g transform={at("head")}>
              <DrawingG d={cExtra} a={a} b={b} />
            </g>
          )}
          {crown && (
            <g transform={`${headT} ${HEAD_SPACE}`}>
              <Crown a={a} b={b} lift={tallHat ? 26 : 0} />
            </g>
          )}
          {cSticker && !stickerBehind && (
            <g transform={at(stickerAnchor)}>
              <DrawingG d={cSticker} a={a} b={b} />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}

/** Filters used by the figure and by drawings. Identical everywhere, so duplicate ids are harmless. */
export function FigureDefs() {
  return (
    <defs>
      <filter id="goo" filterUnits="userSpaceOnUse" x="-200" y="-200" width="400" height="600">
        <feGaussianBlur in="SourceGraphic" stdDeviation="6" />
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
      </filter>
      {/* a gentler melt for hand-drawn lines, so thin strokes survive */}
      <filter id="goo2" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" />
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6" />
      </filter>
    </defs>
  );
}

/** Smooth path through a flat [x,y,x,y…] point list. */
export function strokePath(p: number[]) {
  if (p.length <= 2) return `M${p[0]},${p[1]} l0.01,0`;
  let d = `M${p[0]},${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = (p[i] + p[i + 2]) / 2;
    const my = (p[i + 1] + p[i + 3]) / 2;
    d += ` Q${p[i]},${p[i + 1]} ${mx},${my}`;
  }
  d += ` L${p[p.length - 2]},${p[p.length - 1]}`;
  return d;
}

/**
 * A user drawing, in the wearer's two tones: an ink outline pass underneath,
 * then the strokes in their tone, both gently melted so they look bubbly.
 */
export function DrawingG({ d, a, b, outline = true }: { d: Drawing; a: string; b: string; outline?: boolean }) {
  const tone = (c: "a" | "b") => (c === "a" ? a : b);
  const draw = (fillFor: (c: "a" | "b") => string, grow: number) =>
    d.items.map((it, i) =>
      it.t === "s" ? (
        <path
          key={i}
          d={strokePath(it.p)}
          stroke={fillFor(it.c)}
          strokeWidth={it.w + grow * 2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ) : (
        <circle key={i} cx={it.x} cy={it.y} r={it.r + grow} fill={fillFor(it.c)} />
      ),
    );
  return (
    <g>
      {outline && <g filter="url(#goo2)">{draw(() => b, 2.6)}</g>}
      <g filter="url(#goo2)">{draw(tone, 0)}</g>
    </g>
  );
}

/* ----------------------------- face ----------------------------- */
// Face/hair/extras use "head space": head centre ≈ (0, 38), radius ≈ 31.

function Face({ face, a, b, lashes }: { face: FigureStyle["face"]; a: string; b: string; lashes: boolean }) {
  const line = { stroke: b, strokeWidth: 3.5, strokeLinecap: "round" as const, fill: "none" };
  const lash = (x: number, ry: number) => {
    const s = Math.sign(x);
    return lashes ? (
      <path
        d={`M${x + s * 3},${38 - ry + 1} l${s * 5},-4 M${x + s * 5.5},${38 - ry + 4} l${s * 5},-2`}
        stroke={b}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    ) : null;
  };
  const eye = (x: number, rx = 5.5, ry = 7.5) => (
    <g key={`e${x}`}>
      <ellipse cx={x} cy={38} rx={rx} ry={ry} fill={b} />
      <circle cx={x + 1.8} cy={35} r={Math.min(2.1, rx * 0.4)} fill={a} />
      {lash(x, ry)}
    </g>
  );
  /** a closed, happy "^" eye */
  const arcEye = (x: number, up = true) => (
    <g key={`a${x}`}>
      <path d={up ? `M${x - 6},40 Q${x},31 ${x + 6},40` : `M${x - 6},36 Q${x},44 ${x + 6},36`} {...line} />
      {lash(x, up ? 6 : 2)}
    </g>
  );
  const eyes = [eye(-11), eye(11)];

  switch (face) {
    case "grin":
      return (
        <>
          {eyes}
          <path d="M-13,49 Q0,49 13,49 Q12,66 0,66 Q-12,66 -13,49 Z" fill={b} />
          <path d="M-9,50.5 Q0,51 9,50.5 Q8,55 0,55 Q-8,55 -9,50.5 Z" fill={a} />
        </>
      );
    case "wink":
      return (
        <>
          {eye(-11)}
          {arcEye(11)}
          <path d="M-10,51 Q0,61 11,50" {...line} />
        </>
      );
    case "kiss":
      return (
        <>
          {eyes}
          <path d="M-2,49 q6,1 3,5 q4,2 -1,6" {...line} strokeWidth={3} />
          {/* a little floating heart */}
          <path d="M24,52 c-3,-5 -10,-2 -7,3 l7,7 l7,-7 c3,-5 -4,-8 -7,-3 z" fill={a} stroke={b} strokeWidth={2.4} strokeLinejoin="round" />
        </>
      );
    case "happy":
      return (
        <>
          {arcEye(-11)}
          {arcEye(11)}
          <path d="M-8,50 Q0,50 8,50 Q7,60 0,60 Q-7,60 -8,50 Z" fill={b} />
        </>
      );
    case "cat":
      return (
        <>
          {[-11, 11].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy={38} rx={6} ry={7.5} fill={b} />
              <ellipse cx={x} cy={38} rx={1.4} ry={5} fill={a} />
              {lash(x, 7.5)}
            </g>
          ))}
          <path d="M-3,46 h6 l-3,3.5 z" fill={b} stroke={b} strokeWidth={2} strokeLinejoin="round" />
          <path d="M-8,52 q4,5 8,0 q4,5 8,0" {...line} strokeWidth={3} />
          {/* whiskers */}
          <path
            d="M-15,46 l-17,-4 M-15,50 l-18,0 M-15,54 l-17,4 M15,46 l17,-4 M15,50 l18,0 M15,54 l17,4"
            stroke={b}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </>
      );
    case "starstruck": {
      const star = (cx: number) =>
        `M${cx},29 L${cx + 2.6},35 L${cx + 9},35.6 L${cx + 4.2},40 L${cx + 5.6},46.4 L${cx},43 L${cx - 5.6},46.4 L${cx - 4.2},40 L${cx - 9},35.6 L${cx - 2.6},35 Z`;
      return (
        <>
          <path d={star(-11)} fill={b} stroke={b} strokeWidth={1.5} strokeLinejoin="round" />
          <path d={star(11)} fill={b} stroke={b} strokeWidth={1.5} strokeLinejoin="round" />
          <circle cx={-10} cy={36} r={1.6} fill={a} />
          <circle cx={12} cy={36} r={1.6} fill={a} />
          <ellipse cx={0} cy={56} rx={7} ry={6} fill={b} />
        </>
      );
    }
    case "tongue":
      return (
        <>
          {eyes}
          <path d="M-11,51 Q0,60 11,51" {...line} />
          <path d="M-5,55 q0,10 5,10 q5,0 5,-10" fill={a} stroke={b} strokeWidth={3} strokeLinejoin="round" />
          <path d="M0,56 v5" stroke={b} strokeWidth={1.8} strokeLinecap="round" />
        </>
      );
    case "sleepy":
      return (
        <>
          {arcEye(-11, false)}
          {arcEye(11, false)}
          <ellipse cx={0} cy={54} rx={3.5} ry={4.5} fill={b} />
          <path d="M22,8 h8 l-8,8 h8 M34,-6 h6 l-6,6 h6" stroke={b} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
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

/* ----------------------------- hair ----------------------------- */

/** Hair & hats are bubble clusters, melted with the goo filter. */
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
  const cap = [...arc(28, -160, -20, 9, 10, 36), { x: 0, y: 8, r: 14 }];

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
    case "ponytail":
      return (
        <>
          {goo([
            ...cap,
            { x: 31, y: 16, r: 9 },
            { x: 41, y: 24, r: 9 },
            { x: 47, y: 36, r: 8.5 },
            { x: 49, y: 48, r: 7.5 },
            { x: 48, y: 59, r: 6.5 },
          ])}
          <circle cx={30} cy={15} r={4.5} fill={a} stroke={b} strokeWidth={2} />
        </>
      );
    case "bun":
      return (
        <>
          {goo([...cap, { x: 0, y: -12, r: 13 }])}
          <path d="M-8,-1 Q0,2 8,-1" stroke={a} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      );
    case "pigtails":
      return (
        <>
          {goo([
            ...cap,
            ...[-1, 1].flatMap((s) => [
              { x: s * 37, y: 36, r: 11 },
              { x: s * 42, y: 49, r: 10 },
              { x: s * 42, y: 61, r: 8 },
            ]),
          ])}
          {[-1, 1].map((s) => (
            <circle key={s} cx={s * 32} cy={28} r={4} fill={a} stroke={b} strokeWidth={2} />
          ))}
        </>
      );
    case "bob":
      return goo([
        ...arc(30, -180, 0, 12, 11, 38),
        { x: 0, y: 9, r: 16 },
        ...[-1, 1].flatMap((s) => [
          { x: s * 32, y: 50, r: 10 },
          { x: s * 31, y: 60, r: 8.5 },
        ]),
      ]);
    case "afro":
      return goo([...arc(33, -200, 20, 14, 14, 32), { x: 0, y: 2, r: 22 }, { x: -18, y: 6, r: 16 }, { x: 18, y: 6, r: 16 }]);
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

/* --------------------------- accessories --------------------------- */

/** Head accessories. `behind` draws the parts that poke out from behind the head (ears, horns…). */
function Extra({ extra, a, b, behind = false }: { extra: FigureStyle["extra"]; a: string; b: string; behind?: boolean }) {
  const ink = { stroke: b, strokeWidth: 4, strokeLinejoin: "round" as const };
  const sides = [-1, 1];
  if (behind) {
    switch (extra) {
      case "catears":
        return (
          <>
            {sides.map((s) => (
              <g key={s}>
                <path d={`M${s * 8},14 Q${s * 18},-24 ${s * 34},-14 Q${s * 36},4 ${s * 30},18 Z`} fill={a} {...ink} />
                <path d={`M${s * 15},8 Q${s * 21},-12 ${s * 29},-7 Q${s * 30},2 ${s * 27},10 Z`} fill={b} />
              </g>
            ))}
          </>
        );
      case "bunnyears":
        return (
          <>
            {sides.map((s) => (
              <g key={s} transform={`rotate(${s * 12} ${s * 13} 12)`}>
                <ellipse cx={s * 13} cy={-22} rx={9} ry={27} fill={a} {...ink} />
                <ellipse cx={s * 13} cy={-20} rx={3.5} ry={18} fill={b} />
              </g>
            ))}
          </>
        );
      case "bearears":
        return (
          <>
            {sides.map((s) => (
              <g key={s}>
                <circle cx={s * 25} cy={8} r={12} fill={a} {...ink} />
                <circle cx={s * 25} cy={8} r={5.5} fill={b} />
              </g>
            ))}
          </>
        );
      case "horns":
        return (
          <>
            {sides.map((s) => (
              <path
                key={s}
                d={`M${s * 10},12 Q${s * 14},-6 ${s * 30},-20 Q${s * 26},-2 ${s * 24},14 Z`}
                fill={b}
                stroke={b}
                strokeWidth={3}
                strokeLinejoin="round"
              />
            ))}
          </>
        );
      case "antennae":
        return (
          <>
            {sides.map((s) => (
              <g key={s}>
                <path d={`M${s * 8},10 Q${s * 10},-10 ${s * 20},-24`} stroke={b} strokeWidth={3.5} fill="none" strokeLinecap="round" />
                <circle cx={s * 21} cy={-26} r={6} fill={a} {...ink} strokeWidth={3} />
              </g>
            ))}
          </>
        );
      default:
        return null;
    }
  }

  switch (extra) {
    case "halo":
      return (
        <g className="fig-crown">
          <ellipse cx={0} cy={-16} rx={22} ry={6} fill="none" stroke={b} strokeWidth={7} />
          <ellipse cx={0} cy={-16} rx={22} ry={6} fill="none" stroke={a} strokeWidth={2.5} />
        </g>
      );
    case "partyhat":
      return (
        <g transform="rotate(14 4 8)">
          <path d="M-14,12 L4,-32 L20,12 Q3,17 -14,12 Z" fill={a} {...ink} />
          <path d="M-6,-6 L12,0 M-10,4 L16,10" stroke={b} strokeWidth={3} strokeLinecap="round" />
          <circle cx={4} cy={-34} r={6} fill={b} />
        </g>
      );
    case "bow":
      return (
        <g transform="translate(-22 10) rotate(-18)">
          <path d="M0,0 L-15,-10 Q-19,0 -15,10 Z M0,0 L15,-10 Q19,0 15,10 Z" fill={b} stroke={b} strokeWidth={3} strokeLinejoin="round" />
          <circle cx={0} cy={0} r={4.5} fill={a} stroke={b} strokeWidth={2.4} />
        </g>
      );
    case "flower":
      return (
        <g transform="translate(-24 12)">
          {[0, 72, 144, 216, 288].map((deg) => (
            <circle
              key={deg}
              cx={Math.cos((deg * Math.PI) / 180) * 7}
              cy={Math.sin((deg * Math.PI) / 180) * 7}
              r={6}
              fill={a}
              stroke={b}
              strokeWidth={2.4}
            />
          ))}
          <circle cx={0} cy={0} r={4.5} fill={b} />
        </g>
      );
    case "sprout":
      return (
        <g>
          <path d="M0,8 Q-2,-4 2,-14" stroke={b} strokeWidth={3.5} fill="none" strokeLinecap="round" />
          <ellipse cx={-7} cy={-15} rx={8} ry={4.5} transform="rotate(-25 -7 -15)" fill={a} stroke={b} strokeWidth={2.6} />
          <ellipse cx={10} cy={-19} rx={9} ry={5} transform="rotate(20 10 -19)" fill={a} stroke={b} strokeWidth={2.6} />
        </g>
      );
    case "glasses":
      return (
        <g fill="none" stroke={b} strokeWidth={3}>
          <circle cx={-11} cy={38} r={10} />
          <circle cx={11} cy={38} r={10} />
          <path d="M-2,37 Q0,34 2,37 M-21,36 L-30,33 M21,36 L30,33" strokeLinecap="round" />
        </g>
      );
    case "earrings":
      return (
        <>
          {sides.map((s) => (
            <g key={s}>
              <path d={`M${s * 30},48 v5`} stroke={b} strokeWidth={2.4} strokeLinecap="round" />
              <circle cx={s * 30} cy={57} r={4} fill={a} stroke={b} strokeWidth={2.4} />
            </g>
          ))}
        </>
      );
    case "headphones":
      return (
        <>
          <path d="M-31,40 A31,33 0 0 1 31,40" stroke={b} strokeWidth={6} fill="none" strokeLinecap="round" />
          {sides.map((s) => (
            <g key={s}>
              <ellipse cx={s * 31} cy={44} rx={8} ry={12} fill={b} />
              <circle cx={s * 31} cy={44} r={3} fill={a} />
            </g>
          ))}
        </>
      );
    default:
      return null;
  }
}

/* ------------------------------ tails ------------------------------ */

/** Tails stick out to the side from behind the hips (body space). */
function Tail({ tail, a, b, hipX }: { tail: FigureStyle["tail"]; a: string; b: string; hipX: number }) {
  const x0 = hipX * 0.5;
  switch (tail) {
    case "cat": {
      const d = `M${x0},176 C${hipX + 34},186 ${hipX + 34},130 ${hipX + 18},112`;
      return (
        <g>
          <path d={d} stroke={b} strokeWidth={16} fill="none" strokeLinecap="round" />
          <path d={d} stroke={a} strokeWidth={8} fill="none" strokeLinecap="round" />
        </g>
      );
    }
    case "bunny":
      return <circle cx={hipX + 6} cy={176} r={12} fill={a} stroke={b} strokeWidth={4} />;
    case "devil": {
      const d = `M${x0},178 C${hipX + 30},192 ${hipX + 30},150 ${hipX + 20},134`;
      const tx = hipX + 20;
      return (
        <g>
          <path d={d} stroke={b} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d={`M${tx},122 L${tx - 9},138 L${tx + 9},136 Z`} fill={b} stroke={b} strokeWidth={3} strokeLinejoin="round" />
        </g>
      );
    }
    default:
      return null;
  }
}

/** Two-tone details on the bottoms: stripes on shorts/leggings, pleats on the skirt. */
function BottomDetail({ bottom, a, hipW, thighX, m }: { bottom: FigureStyle["bottom"]; a: string; hipW: number; thighX: number; m: number }) {
  const props = { stroke: a, strokeWidth: 2.4, strokeLinecap: "round" as const, fill: "none" };
  if (bottom === "skirt") {
    return <path d={`M${-hipW * 0.5},178 l-3,16 M0,180 v17 M${hipW * 0.5},178 l3,16`} {...props} />;
  }
  if (bottom === "leggings") {
    const x = thighX + 9 + 8 * m;
    return <path d={`M${-x},172 L${-(x + 4)},268 M${x},172 L${x + 4},268`} {...props} />;
  }
  const x = thighX + 11 + 9 * m;
  return <path d={`M${-x},176 l-1,16 M${x},176 l1,16`} {...props} />;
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
    case "kettlebell":
      return (
        <g>
          <circle cx={x} cy={y - 2} r={10} fill="none" stroke={b} strokeWidth={6} />
          <circle cx={x} cy={y + 20} r={17} fill={b} />
          <path d={`M${x - 9},${y + 13} q4,-6 10,-5`} stroke={a} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        </g>
      );
    case "banana":
      return (
        <g transform={`rotate(-20 ${x} ${y})`}>
          <path
            d={`M${x - 4},${y + 2} Q${x + 2},${y - 34} ${x + 26},${y - 46} Q${x + 14},${y - 20} ${x + 6},${y + 4} Z`}
            fill={a}
            stroke={b}
            strokeWidth={3.5}
            strokeLinejoin="round"
          />
          <circle cx={x + 26} cy={y - 46} r={3} fill={b} />
          <path d={`M${x + 4},${y - 8} Q${x + 8},${y - 26} ${x + 20},${y - 38}`} stroke={b} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        </g>
      );
    case "burger":
      return (
        <g>
          <path d={`M${x - 20},${y - 24} Q${x},${y - 50} ${x + 20},${y - 24} Z`} fill={a} stroke={b} strokeWidth={3.5} strokeLinejoin="round" />
          <rect x={x - 22} y={y - 24} width={44} height={9} rx={4.5} fill={b} />
          <path d={`M${x - 20},${y - 13} h40 Q${x + 18},${y - 4} ${x},${y - 4} Q${x - 18},${y - 4} ${x - 20},${y - 13} Z`} fill={a} stroke={b} strokeWidth={3.5} strokeLinejoin="round" />
          <path d={`M${x - 8},${y - 36} h2 M${x + 4},${y - 39} h2 M${x - 1},${y - 31} h2`} stroke={b} strokeWidth={2.4} strokeLinecap="round" />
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
