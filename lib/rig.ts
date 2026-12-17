/**
 * The figure's skeleton. Shared by the renderer and the pose/drawing editors.
 *
 * A Pose is a set of absolute joint angles (degrees, 0 = pointing right,
 * 90 = pointing down) plus a spine lean and head tilt. Bone lengths come from
 * the body, so any pose fits any body, at any weight.
 *
 * Coordinates are "body space": x centred on 0, y down, feet on the ground ≈ 292.
 */

export type Pose = {
  lean: number; // spine lean, degrees (+ = leaning right)
  tilt: number; // head tilt, degrees
  ra1: number; // right upper arm
  ra2: number; // right forearm
  la1: number;
  la2: number;
  rl1: number; // right thigh
  rl2: number; // right shin
  ll1: number;
  ll2: number;
};

export const POSE_PRESETS: Record<"relaxed" | "flex" | "hips" | "wave", Pose> = {
  relaxed: { lean: 0, tilt: 0, ra1: 57, ra2: 80, la1: 123, la2: 100, rl1: 84, rl2: 90, ll1: 96, ll2: 90 },
  flex: { lean: 0, tilt: 0, ra1: -8, ra2: -95, la1: 188, la2: 275, rl1: 82, rl2: 90, ll1: 98, ll2: 90 },
  hips: { lean: 0, tilt: 0, ra1: 50, ra2: 145, la1: 130, la2: 35, rl1: 80, rl2: 88, ll1: 100, ll2: 92 },
  wave: { lean: -3, tilt: 6, ra1: -35, ra2: -60, la1: 123, la2: 100, rl1: 84, rl2: 90, ll1: 96, ll2: 90 },
};

export type Pt = { x: number; y: number };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (deg: number, len: number): Pt => ({ x: Math.cos(rad(deg)) * len, y: Math.sin(rad(deg)) * len });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });

export type Body = ReturnType<typeof bodyFor>;

/** Body measurements from type, weight and height. */
export function bodyFor(kind: "guy" | "girl", weightKg: number | null, heightCm: number | null) {
  const h = clamp(heightCm ?? 175, 145, 210);
  const w = weightKg ?? 22 * (h / 100) ** 2;
  const bmi = w / (h / 100) ** 2;
  const m = clamp((bmi - 18) / (30 - 18), 0, 1); // 0 = noodle, 1 = balloon tank
  const hf = clamp(1 + ((h - 175) / 175) * 1.8, 0.78, 1.22); // exaggerated height
  const girl = kind === "girl";
  const sw = girl ? 20 + 20 * m : 22 + 24 * m;
  const belly = m > 0.6 ? (m - 0.6) * (girl ? 24 : 30) : 0;
  return {
    m,
    hf,
    girl,
    sw,
    pecR: girl ? 14 + 13 * m : 17 + 17 * m,
    pecX: girl ? 7 + 9 * m : 7 + 12 * m,
    belly,
    waistR: girl ? 12 + 12 * m + belly : 16 + 14 * m + belly,
    hipRx: girl ? 24 + 18 * m : 19 + 15 * m,
    hipRy: girl ? 17 + 7 * m : 15 + 6 * m,
    thighX: girl ? 13 + 10 * m : 11 + 9 * m,
    neckR: (girl ? 9 : 10) + (girl ? 7 : 9) * m,
    shoulderR: 11 + 13 * m,
    bicR: girl ? 8 + 14 * m : 9 + 17 * m,
    elbowR: 6 + 5 * m,
    foreR: girl ? 6 + 9 * m : 7 + 10 * m,
    handR: 10 + 5 * m,
    thighR: (girl ? 15 : 14) + 13 * m,
    kneeR: 9 + 8 * m,
    calfR: 10 + 9 * m,
    ankleR: 8 + 5 * m,
    footR: 17 + 5 * m,
    upperArm: 40 + 6 * m,
    foreArm: 40 + 4 * m,
    thigh: 46,
    shin: 58,
    // scale used by drawings attached to the torso / hips, so they fit any body
    chestScale: sw / 31.6,
    hipScale: (girl ? 24 + 18 * m : 19 + 15 * m) / 25,
  };
}

export const HIP_PIVOT: Pt = { x: 0, y: 166 }; // spine leans around here
export const NECK_PIVOT: Pt = { x: 0, y: 72 }; // head tilts around here
const GROUND_ANKLE = 280;

/** Joint positions for a body in a pose (upper-body joints are before the spine lean is applied). */
export function rigFor(body: Body, pose: Pose) {
  const sR: Pt = { x: body.sw, y: 92 };
  const sL: Pt = { x: -body.sw, y: 92 };
  const eR = add(sR, dir(pose.ra1, body.upperArm));
  const hR = add(eR, dir(pose.ra2, body.foreArm));
  const eL = add(sL, dir(pose.la1, body.upperArm));
  const hL = add(eL, dir(pose.la2, body.foreArm));
  const hipR: Pt = { x: body.thighX, y: 176 };
  const hipL: Pt = { x: -body.thighX, y: 176 };
  const kR = add(hipR, dir(pose.rl1, body.thigh));
  const aR = add(kR, dir(pose.rl2, body.shin));
  const kL = add(hipL, dir(pose.ll1, body.thigh));
  const aL = add(kL, dir(pose.ll2, body.shin));
  // keep the lower foot on the ground (bent legs squat the body down)
  const groundShift = GROUND_ANKLE - Math.max(aR.y, aL.y);
  return { sR, sL, eR, hR, eL, hL, hipR, hipL, kR, aR, kL, aL, groundShift };
}
export type Rig = ReturnType<typeof rigFor>;

/** How strongly an arm is flexed (0..1), from the elbow bend: drives the bicep bulge. */
export function flexAmount(a1: number, a2: number) {
  let d = Math.abs(((a2 - a1 + 540) % 360) - 180);
  d = 180 - d; // 0 = straight, 180 = folded
  return clamp((d - 45) / 75, 0, 1);
}

/** Side the elbow bends to (+1 / -1), so the bicep bulges outward. */
export function bendSign(a1: number, a2: number) {
  const d = ((a2 - a1 + 540) % 360) - 180;
  return d >= 0 ? 1 : -1;
}

export function rotateAround(p: Pt, c: Pt, deg: number): Pt {
  const r = rad(deg);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * Math.cos(r) - dy * Math.sin(r), y: c.y + dx * Math.sin(r) + dy * Math.cos(r) };
}

/* ---------------- poses: blend, mirror, validate ---------------- */

const lerpAngle = (a: number, b: number, t: number) => {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * t;
};

export function blendPose(p: Pose, q: Pose, t: number): Pose {
  const out = {} as Pose;
  for (const k of Object.keys(p) as (keyof Pose)[]) out[k] = lerpAngle(p[k], q[k], t);
  return out;
}

/** Swap left and right. */
export function mirrorPose(p: Pose): Pose {
  const m = (a: number) => 180 - a;
  return {
    lean: -p.lean,
    tilt: -p.tilt,
    ra1: m(p.la1),
    ra2: m(p.la2),
    la1: m(p.ra1),
    la2: m(p.ra2),
    rl1: m(p.ll1),
    rl2: m(p.ll2),
    ll1: m(p.rl1),
    ll2: m(p.rl2),
  };
}

export const POSE_KEYS: (keyof Pose)[] = ["lean", "tilt", "ra1", "ra2", "la1", "la2", "rl1", "rl2", "ll1", "ll2"];

export function sanitizePose(raw: unknown): Pose | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out = {} as Pose;
  for (const k of POSE_KEYS) {
    const v = Number(r[k]);
    if (!Number.isFinite(v)) return null;
    out[k] = k === "lean" ? clamp(v, -25, 25) : k === "tilt" ? clamp(v, -40, 40) : ((((v + 180) % 360) + 360) % 360) - 180;
    out[k] = Math.round(out[k] * 10) / 10;
  }
  return out;
}

/* ---------------- inverse kinematics for the pose editor ---------------- */

/**
 * Two-bone IK: angles (absolute degrees) for bones of length a and b from
 * root to reach target, bending to the given side.
 */
export function solveTwoBone(root: Pt, target: Pt, a: number, b: number, side: number) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 0.5, a + b - 0.5);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const A = Math.acos(cosA) * -side;
  const a1 = base + A;
  const elbow = { x: root.x + Math.cos(a1) * a, y: root.y + Math.sin(a1) * a };
  const a2 = Math.atan2(root.y + Math.sin(base) * d - elbow.y, root.x + Math.cos(base) * d - elbow.x);
  return { a1: (a1 * 180) / Math.PI, a2: (a2 * 180) / Math.PI };
}

export const angleTo = (from: Pt, to: Pt) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;

/* ---------------- anchors: where attached drawings sit ---------------- */

/** Transform from figure root space to the body (applies height and ground contact). */
export const rootTransform = (body: Body, rig: Rig) =>
  `translate(0 300) scale(${body.hf}) translate(0 -300) translate(0 ${rig.groundShift.toFixed(2)})`;

export const upperTransform = (pose: Pose) => `rotate(${pose.lean} ${HIP_PIVOT.x} ${HIP_PIVOT.y})`;
export const headTransform = (pose: Pose) => `${upperTransform(pose)} rotate(${pose.tilt} ${NECK_PIVOT.x} ${NECK_PIVOT.y})`;
/** Face/hair/extras use "head space": head centre ≈ (0, 38). */
export const HEAD_SPACE = "translate(0 36) scale(1.22) translate(0 -38)";

/** Transform (inside the body) that places a drawing for an anchor; drawing origin = the anchor point. */
export function anchorTransform(anchor: string, body: Body, rig: Rig, pose: Pose): string {
  const up = upperTransform(pose);
  switch (anchor) {
    case "head":
      return `${headTransform(pose)} ${HEAD_SPACE} translate(0 38)`;
    case "chest":
    case "back":
      return `${up} translate(0 110) scale(${body.chestScale.toFixed(3)})`;
    case "hips":
      return `translate(0 172) scale(${body.hipScale.toFixed(3)})`;
    case "rhand":
      return `${up} translate(${rig.hR.x.toFixed(1)} ${rig.hR.y.toFixed(1)})`;
    case "lhand":
      return `${up} translate(${rig.hL.x.toFixed(1)} ${rig.hL.y.toFixed(1)}) scale(-1 1)`;
    case "rfoot":
      return `translate(${(rig.aR.x + 7).toFixed(1)} ${(rig.aR.y + 12).toFixed(1)})`;
    case "lfoot":
      return `translate(${(rig.aL.x - 7).toFixed(1)} ${(rig.aL.y + 12).toFixed(1)}) scale(-1 1)`;
    default:
      return "";
  }
}
