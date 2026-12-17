"use client";

import { useMemo, useRef, useState } from "react";
import BulkFigure, { FigureDefs } from "../BulkFigure";
import type { FigureStyle } from "@/lib/figure";
import type { Parts } from "@/lib/creations-shared";
import {
  angleTo,
  bodyFor,
  HIP_PIVOT,
  mirrorPose,
  NECK_PIVOT,
  POSE_PRESETS,
  rigFor,
  rotateAround,
  solveTwoBone,
  type Pose,
  type Pt,
} from "@/lib/rig";

type Joint = "head" | "chest" | "relbow" | "rhand" | "lelbow" | "lhand" | "rknee" | "rfoot" | "lknee" | "lfoot";
const UPPER: Joint[] = ["head", "relbow", "rhand", "lelbow", "lhand"];
const PRESET_LABEL = { relaxed: "Chill", flex: "Double bicep", hips: "Hands on hips", wave: "Wave" } as const;
const norm = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Drag the joints. Hands and feet use 2-bone IK (the elbow/knee follows),
 * elbows and knees swing the upper bone, the chest leans the spine, the head tilts.
 */
export default function PoseEditor({
  pose,
  onChange,
  style,
  parts,
  weightKg,
  heightCm,
  compact = false,
}: {
  pose: Pose;
  onChange: (p: Pose) => void;
  style: FigureStyle;
  parts: Parts;
  weightKg: number | null;
  heightCm: number | null;
  compact?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ j: Joint; shift: number } | null>(null);
  const body = useMemo(() => bodyFor(style.body, weightKg, heightCm), [style.body, weightKg, heightCm]);
  const rig = rigFor(body, pose);
  const noPoseParts = { ...parts, pose: undefined };

  // body space -> figure root space (what the overlay svg draws in)
  const toWorld = (p: Pt, upper: boolean, shift = rig.groundShift): Pt => {
    const q = upper ? rotateAround(p, HIP_PIVOT, pose.lean) : p;
    return { x: q.x * body.hf, y: 300 + (q.y + shift - 300) * body.hf };
  };
  const toLocal = (p: Pt, upper: boolean, shift: number): Pt => {
    const q = { x: p.x / body.hf, y: 300 + (p.y - 300) / body.hf - shift };
    return upper ? rotateAround(q, HIP_PIVOT, -pose.lean) : q;
  };

  const headPt = rotateAround({ x: 0, y: 28 }, NECK_PIVOT, pose.tilt);
  const joints: Record<Joint, Pt> = {
    head: headPt,
    chest: { x: 0, y: 104 },
    relbow: rig.eR,
    rhand: rig.hR,
    lelbow: rig.eL,
    lhand: rig.hL,
    rknee: rig.kR,
    rfoot: rig.aR,
    lknee: rig.kL,
    lfoot: rig.aL,
  };

  /** which side the limb currently bends to, for IK (defaults outward when straight) */
  const sideOf = (root: Pt, a1: number, end: Pt, outward: number) => {
    const diff = norm(angleTo(root, end) - a1);
    return Math.abs(diff) < 3 ? outward : diff >= 0 ? 1 : -1;
  };

  function apply(j: Joint, world: Pt, shift: number) {
    const upper = UPPER.includes(j);
    const p = toLocal(world, upper, shift);
    const n = { ...pose };
    switch (j) {
      case "head":
        n.tilt = clamp(norm(angleTo(NECK_PIVOT, p) + 90), -40, 40);
        break;
      case "chest":
        n.lean = clamp(norm(angleTo(HIP_PIVOT, p) + 90), -25, 25);
        break;
      case "relbow":
        n.ra1 = angleTo(rig.sR, p);
        break;
      case "lelbow":
        n.la1 = angleTo(rig.sL, p);
        break;
      case "rhand": {
        const s = solveTwoBone(rig.sR, p, body.upperArm, body.foreArm, sideOf(rig.sR, pose.ra1, rig.hR, 1));
        n.ra1 = s.a1;
        n.ra2 = s.a2;
        break;
      }
      case "lhand": {
        const s = solveTwoBone(rig.sL, p, body.upperArm, body.foreArm, sideOf(rig.sL, pose.la1, rig.hL, -1));
        n.la1 = s.a1;
        n.la2 = s.a2;
        break;
      }
      case "rknee":
        n.rl1 = angleTo(rig.hipR, p);
        break;
      case "lknee":
        n.ll1 = angleTo(rig.hipL, p);
        break;
      case "rfoot": {
        const s = solveTwoBone(rig.hipR, p, body.thigh, body.shin, sideOf(rig.hipR, pose.rl1, rig.aR, 1));
        n.rl1 = s.a1;
        n.rl2 = s.a2;
        break;
      }
      case "lfoot": {
        const s = solveTwoBone(rig.hipL, p, body.thigh, body.shin, sideOf(rig.hipL, pose.ll1, rig.aL, -1));
        n.ll1 = s.a1;
        n.ll2 = s.a2;
        break;
      }
    }
    for (const k of Object.keys(n) as (keyof Pose)[]) n[k] = Math.round(n[k] * 10) / 10;
    onChange(n);
  }

  function worldFromEvent(e: React.PointerEvent) {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  return (
    <div className={`editor ${compact ? "compact" : ""}`}>
      <div className="draw-stage">
        <div className="draw-guide solid" aria-hidden>
          <BulkFigure style={style} parts={noPoseParts} weightKg={weightKg} heightCm={heightCm} size={440} animate={false} pose={pose} />
        </div>
        <svg
          ref={svgRef}
          viewBox="-130 -75 260 380"
          className="draw-svg pose-svg"
          onPointerMove={(e) => {
            if (!drag) return;
            const w = worldFromEvent(e);
            if (w) apply(drag.j, w, drag.shift);
          }}
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
          role="img"
          aria-label="Pose editor: drag the dots"
        >
          <FigureDefs />
          {(Object.keys(joints) as Joint[]).map((j) => {
            const w = toWorld(joints[j], UPPER.includes(j) || j === "chest");
            const big = j === "head" || j === "chest";
            return (
              <circle
                key={j}
                cx={w.x}
                cy={w.y}
                r={big ? 9 : 7.5}
                className={`joint ${j} ${drag?.j === j ? "active" : ""}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture(e.pointerId);
                  setDrag({ j, shift: rig.groundShift });
                }}
              >
                <title>{j}</title>
              </circle>
            );
          })}
        </svg>
      </div>
      <div className="tools">
        <div className="tool-row wrap">
          <span className="field-label">Start from</span>
          <div className="chips">
            {(Object.keys(POSE_PRESETS) as (keyof typeof POSE_PRESETS)[]).map((k) => (
              <button key={k} type="button" className="chip" onClick={() => onChange({ ...POSE_PRESETS[k] })}>
                {PRESET_LABEL[k]}
              </button>
            ))}
          </div>
        </div>
        <div className="tool-row">
          <button type="button" className="ghost small" onClick={() => onChange(mirrorPose(pose))}>
            🪞 Mirror
          </button>
          <button type="button" className="ghost small" onClick={() => onChange({ ...POSE_PRESETS.relaxed })}>
            ↺ Reset
          </button>
        </div>
        {!compact && <p className="hint">Drag the yellow dots. Hands and feet pull the whole arm or leg; the big dots tilt the head and lean the body.</p>}
      </div>
    </div>
  );
}
