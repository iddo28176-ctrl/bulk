"use client";

import { useId, useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Avatar from "./Avatar";
import { applyPending, useMyPending } from "@/lib/optimistic";

type Series = {
  id: number;
  name: string;
  color: string;
  avatarUrl: string | null;
  points: { date: string; weight: number }[];
};

type Mode = "gain" | "kg";
const RANGES = [
  { key: "1W", days: 7 },
  { key: "1M", days: 30 },
  { key: "3M", days: 91 },
  { key: "All", days: Infinity },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const DAY = 86_400_000;
const dayLabel = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`;

/** Round-number axis ticks (0.5, 1, 2, 5, 10…) covering [min, max]. */
function niceTicks(min: number, max: number, target = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return undefined;
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const raw = (max - min) / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= max + step * 0.999; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

export default function WeightChart({
  lifters: lifterProps,
  highlightId,
  goal,
  unit = "kg",
}: {
  lifters: Series[];
  highlightId?: number;
  goal?: number | null; // draws a goal line in kg mode (profile page)
  unit?: "kg" | "%"; // "%": series are already percentages (guild race); no Gain/Weight toggle
}) {
  let lifters = lifterProps;
  const pct = unit === "%";
  const uid = useId().replace(/:/g, "");
  const [modeState, setMode] = useState<Mode>("gain");
  const mode: Mode = pct ? "kg" : modeState; // percent series are plotted as-is
  const [range, setRange] = useState<RangeKey>("All");
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [focus, setFocus] = useState<number | null>(null);

  // my not-yet-confirmed weigh-ins show up instantly
  const pending = useMyPending();
  lifters = useMemo(
    () => lifterProps.map((l) => (l.id === highlightId ? { ...l, points: applyPending(l.points, pending) } : l)),
    [lifterProps, highlightId, pending],
  );
  const visible = lifters.filter((l) => !hidden.has(l.id));

  const { data, lastT, ticks } = useMemo(() => {
    const allT = lifters.flatMap((l) => l.points.map((p) => Date.parse(p.date)));
    const maxT = Math.max(...allT);
    const days = RANGES.find((r) => r.key === range)!.days;
    const cutoff = Number.isFinite(days) ? maxT - days * DAY : -Infinity;

    const rows = new Map<number, Record<string, number>>();
    const lastT: Record<number, number> = {};
    for (const l of lifters) {
      // Gain is measured from the weight at the start of the selected range.
      let base: number | undefined;
      for (const p of l.points) if (Date.parse(p.date) <= cutoff) base = p.weight;
      for (const p of l.points) {
        const t = Date.parse(p.date);
        if (t < cutoff) continue;
        base ??= p.weight;
        const row = rows.get(t) ?? { t };
        row[`u${l.id}`] = Math.round((mode === "kg" ? p.weight : p.weight - base) * 10) / 10;
        rows.set(t, row);
        lastT[l.id] = t;
      }
    }
    const data = [...rows.values()].sort((a, b) => a.t - b.t);
    const vals = data.flatMap((r) => Object.entries(r).filter(([k]) => k !== "t").map(([, v]) => v));
    if (mode === "kg" && goal != null) vals.push(goal);
    if (mode === "gain" || unit === "%") vals.push(0);
    const ticks = niceTicks(Math.min(...vals), Math.max(...vals));
    return { data, lastT, ticks };
  }, [lifters, mode, range, goal]);

  const byKey = useMemo(() => new Map(lifters.map((l) => [`u${l.id}`, l])), [lifters]);

  function toggle(id: number) {
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  const opacity = (id: number) => (focus == null || focus === id ? 1 : 0.15);

  return (
    <div className="chart">
      <div className="chart-controls">
        {pct ? <span className="muted small-text">Average % gained per member</span> : <div className="seg">
          <button className={mode === "gain" ? "on" : ""} onClick={() => setMode("gain")}>
            Gain
          </button>
          <button className={mode === "kg" ? "on" : ""} onClick={() => setMode("kg")}>
            Weight
          </button>
        </div>}
        <div className="seg">
          {RANGES.map((r) => (
            <button key={r.key} className={range === r.key ? "on" : ""} onClick={() => setRange(r.key)}>
              {r.key}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-box">
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 22, right: 26, left: -14, bottom: 0 }}>
            <defs>
              {lifters.map((l) => (
                <linearGradient key={l.id} id={`fill-${uid}-${l.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={l.color} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={l.color} stopOpacity={0} />
                </linearGradient>
              ))}
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              {lifters.map((l) => (
                <clipPath key={l.id} id={`av-${uid}-${l.id}`} clipPathUnits="objectBoundingBox">
                  <circle cx="0.5" cy="0.5" r="0.5" />
                </clipPath>
              ))}
            </defs>

            <CartesianGrid stroke="rgba(33,28,82,0.12)" strokeDasharray="4 6" vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={dayLabel}
              stroke="#57548a"
              tickLine={false}
              axisLine={false}
              fontSize={11}
              minTickGap={24}
            />
            <YAxis
              stroke="#57548a"
              tickLine={false}
              axisLine={false}
              fontSize={11}
              width={48}
              ticks={ticks}
              domain={ticks ? [ticks[0], ticks[ticks.length - 1]] : ["auto", "auto"]}
              interval={0}
              tickFormatter={(v: number) => {
                const t = Number.isInteger(v) ? v.toFixed(0) : String(v);
                if (pct) return `${v > 0 ? "+" : ""}${t}%`;
                return mode === "gain" && v > 0 ? `+${t}` : t;
              }}
              allowDecimals
            />
            {(mode === "gain" || pct) && <ReferenceLine y={0} stroke="#211c52" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />}
            {mode === "kg" && goal != null && (
              <ReferenceLine
                y={goal}
                stroke="#0b7a52"
                strokeDasharray="6 4"
                label={{ value: `Goal ${goal}`, fill: "#0b7a52", fontSize: 11, position: "insideTopLeft" }}
              />
            )}
            <Tooltip
              cursor={{ stroke: "#211c52", strokeWidth: 2, strokeDasharray: "2 5" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const items = payload
                  .filter((p) => p.value != null && p.stroke !== "#211c52")
                  .sort((a, b) => Number(b.value) - Number(a.value));
                return (
                  <div className="tip">
                    <div className="tip-date">{dayLabel(Number(label))}</div>
                    {items.map((p) => {
                      const l = byKey.get(String(p.dataKey))!;
                      const v = Number(p.value);
                      return (
                        <div key={l.id} className="tip-row">
                          <span className="dot" style={{ background: l.color }} />
                          <span className="tip-name">{l.name}</span>
                          <strong>{pct ? `${signed(v)}%` : `${mode === "gain" ? signed(v) : v.toFixed(1)} kg`}</strong>
                        </div>
                      );
                    })}
                  </div>
                );
              }}
            />
            {visible.map((l) => {
              const me = l.id === highlightId;
              return [
                <Area
                  key={`ink-${l.id}`}
                  type="monotone"
                  dataKey={`u${l.id}`}
                  stroke="#211c52"
                  strokeWidth={(me ? 3.5 : 2.5) + 4}
                  strokeOpacity={opacity(l.id)}
                  fill="none"
                  baseValue={mode === "kg" ? (ticks?.[0] ?? "dataMin") : 0}
                  connectNulls
                  isAnimationActive={false}
                  dot={false}
                  activeDot={false}
                  tooltipType="none"
                  legendType="none"
                />,
                <Area
                  key={l.id}
                  type="monotone"
                  dataKey={`u${l.id}`}
                  name={l.name}
                  stroke={l.color}
                  strokeWidth={me ? 3.5 : 2.5}
                  strokeOpacity={opacity(l.id)}
                  fill={`url(#fill-${uid}-${l.id})`}
                  fillOpacity={focus == null ? (visible.length > 3 ? 0.5 : 1) : focus === l.id ? 1 : 0}
                  baseValue={mode === "kg" ? (ticks?.[0] ?? "dataMin") : 0}
                  connectNulls
                  isAnimationActive={false}
                  activeDot={{ r: 6, stroke: "#211c52", strokeWidth: 2.5 }}
                  dot={(p: { cx?: number; cy?: number; payload?: { t: number }; index?: number }) => {
                    const key = `${l.id}-${p.index}`;
                    if (p.cx == null || p.cy == null || p.payload?.t !== lastT[l.id])
                      return <g key={key} />;
                    return <EndAvatar key={key} cx={p.cx} cy={p.cy} l={l} faded={opacity(l.id) < 1} clipId={`av-${uid}-${l.id}`} />;
                  }}
                />,
              ];
            })}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {lifters.length > 1 && (
        <div className="legend">
          {lifters.map((l) => (
            <button
              key={l.id}
              className={`legend-chip ${hidden.has(l.id) ? "off" : ""}`}
              style={{ borderColor: hidden.has(l.id) ? "#2a2d35" : l.color }}
              onClick={() => toggle(l.id)}
              onMouseEnter={() => setFocus(l.id)}
              onMouseLeave={() => setFocus(null)}
              title="Tap to show/hide"
            >
              <Avatar name={l.name} color={l.color} url={l.avatarUrl} size={20} />
              {l.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The lifter's avatar riding the tip of their line. */
function EndAvatar({ cx, cy, l, faded, clipId }: { cx: number; cy: number; l: Series; faded: boolean; clipId: string }) {
  const r = 12;
  const letter = Array.from(l.name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <g opacity={faded ? 0.25 : 1} style={{ filter: "none" }}>
      <circle cx={cx} cy={cy} r={r + 4.5} fill="#211c52" />
      <circle cx={cx} cy={cy} r={r + 2.5} fill={l.color} />
      {l.avatarUrl ? (
        <image
          href={l.avatarUrl}
          x={cx - r}
          y={cy - r}
          width={r * 2}
          height={r * 2}
          clipPath={`url(#${clipId})`}
          preserveAspectRatio="xMidYMid slice"
        />
      ) : (
        <>
          <circle cx={cx} cy={cy} r={r} fill="#ffffff" />
          <text x={cx} y={cy} dy="0.35em" textAnchor="middle" fontSize={12} fontWeight={800} fill="#211c52">
            {letter}
          </text>
        </>
      )}
    </g>
  );
}
