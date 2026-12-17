"use client";

import { useEffect, useRef, useState } from "react";
import BulkFigure from "./BulkFigure";
import { blendPose, type Pose } from "@/lib/rig";
import { SPEEDS, isCustom, type Anim } from "@/lib/creations-shared";

type Props = React.ComponentProps<typeof BulkFigure>;

/**
 * The figure, animated if it wears a custom animation.
 * Animation runs at ~24 fps, only while on screen and the tab is visible,
 * and shows just the first frame for people who prefer reduced motion.
 */
export default function Figure(props: Props) {
  const part = isCustom(props.style.pose) ? props.parts?.pose : undefined;
  if (part?.kind === "anim" && !props.pose) return <AnimatedFigure {...props} anim={part.data} />;
  return <BulkFigure {...props} />;
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Pose at time t (ms) in a looping animation, easing between frames. */
export function poseAt(anim: Anim, t: number): Pose {
  const step = SPEEDS[anim.speed];
  const n = anim.frames.length;
  const pos = (t / step) % n;
  const i = Math.floor(pos);
  const k = pos - i;
  // hold each frame for a moment, then move
  const move = Math.max(0, (k - 0.25) / 0.75);
  return blendPose(anim.frames[i], anim.frames[(i + 1) % n], easeInOut(move));
}

export function AnimatedFigure({ anim, ...props }: Props & { anim: Anim }) {
  const [pose, setPose] = useState<Pose>(anim.frames[0]);
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setPose(anim.frames[0]);
      return;
    }
    let raf = 0;
    let visible = true;
    let last = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible || document.hidden || now - last < 40) return;
      last = now;
      setPose(poseAt(anim, now - t0));
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [anim]);

  return (
    <span ref={wrap} className="fig-wrap">
      <BulkFigure {...props} pose={pose} />
    </span>
  );
}
