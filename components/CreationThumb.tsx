import BulkFigure, { DrawingG, FigureDefs } from "./BulkFigure";
import type { FigureStyle } from "@/lib/figure";
import type { Creation, Drawing } from "@/lib/creations-shared";

/** Bounding box of a drawing (for thumbnails). */
function bbox(d: Drawing) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const it of d.items) {
    if (it.t === "o") {
      x0 = Math.min(x0, it.x - it.r); x1 = Math.max(x1, it.x + it.r);
      y0 = Math.min(y0, it.y - it.r); y1 = Math.max(y1, it.y + it.r);
    } else {
      for (let i = 0; i < it.p.length; i += 2) {
        x0 = Math.min(x0, it.p[i] - it.w); x1 = Math.max(x1, it.p[i] + it.w);
        y0 = Math.min(y0, it.p[i + 1] - it.w); y1 = Math.max(y1, it.p[i + 1] + it.w);
      }
    }
  }
  const pad = 6;
  const w = Math.max(10, x1 - x0) + pad * 2;
  const h = Math.max(10, y1 - y0) + pad * 2;
  const s = Math.max(w, h);
  return `${(x0 + x1) / 2 - s / 2} ${(y0 + y1) / 2 - s / 2} ${s} ${s}`;
}

/** Small preview of a creation: the drawing itself, or a mini figure in the pose. */
export default function CreationThumb({ c, style, size = 34 }: { c: Creation; style: FigureStyle; size?: number }) {
  if (c.kind === "pose" || c.kind === "anim") {
    const pose = c.kind === "pose" ? c.data : c.data.frames[0];
    return (
      <span className="thumb fig-thumb" style={{ width: size, height: size }}>
        <BulkFigure style={style} weightKg={null} heightCm={null} size={size * 1.25} animate={false} pose={pose} />
        {c.kind === "anim" && <span className="thumb-badge">▶</span>}
      </span>
    );
  }
  return (
    <svg className="thumb" viewBox={bbox(c.data)} width={size} height={size} aria-hidden>
      <FigureDefs />
      <DrawingG d={c.data} a={style.a} b={style.b} />
    </svg>
  );
}
