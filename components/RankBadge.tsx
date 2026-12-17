/** All-time place badge. Top places get progressively fancier styling. */
export default function RankBadge({ rank, size = "sm" }: { rank: number | null; size?: "sm" | "lg" }) {
  if (rank == null) return null;
  const tier = rank === 1 ? "gold" : rank === 2 ? "silver" : rank === 3 ? "bronze" : rank <= 5 ? "top" : "plain";
  const icon = rank === 1 ? "👑" : rank === 2 ? "⚔️" : rank === 3 ? "🛡️" : rank <= 5 ? "★" : "";
  return (
    <span className={`rank-badge tier-${tier} ${size}`} title={`#${rank} all-time`}>
      {icon && <span className="rb-icon">{icon}</span>}#{rank}
    </span>
  );
}

export function ScoreChip({ score, crowns }: { score: number; crowns: number }) {
  if (score === 0) return null;
  return (
    <span className="score-chip" title={`${score} points · ${crowns} weekly wins`}>
      🏆 {score}
      {crowns > 0 && <span className="crowns">· 👑×{crowns}</span>}
    </span>
  );
}
