/**
 * A flag on a little pole, waving in the wind. The image is cut into vertical
 * strips that bob up and down slightly out of phase (transform only: cheap),
 * with the wave growing away from the pole. Server-safe.
 */
export default function WavingFlag({
  url,
  width = 24,
  title,
  still = false,
}: {
  url: string;
  width?: number;
  title?: string;
  still?: boolean;
}) {
  const h = Math.round((width * 2) / 3);
  const n = width >= 90 ? 16 : width >= 44 ? 9 : 5;
  const sw = width / n;
  const amp = Math.max(1.2, width / 22);
  return (
    <span
      className={`flag${still ? " still" : ""}`}
      style={{ width: width + 4, height: h + amp * 2 + 8, ["--amp" as string]: `${amp}px` }}
      title={title}
      role="img"
      aria-label={title ? `Flag of ${title}` : "Guild flag"}
    >
      <span className="flag-pole" />
      <span className="flag-cloth" style={{ width, height: h, top: amp + 2 }}>
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            className="flag-slice"
            style={{
              left: i * sw,
              width: sw + 0.75,
              backgroundImage: `url("${url}")`,
              backgroundSize: `${width}px ${h}px`,
              backgroundPosition: `${-i * sw}px 0`,
              animationDelay: `${(-i * 0.11).toFixed(2)}s`,
              ["--k" as string]: (0.25 + (0.75 * i) / Math.max(1, n - 1)).toFixed(2),
            }}
          />
        ))}
      </span>
    </span>
  );
}

/** The small flag that sits beside a member's name everywhere. */
export function GuildMark({ guild }: { guild: { name: string; tag: string; flagUrl: string } | null }) {
  if (!guild) return null;
  return <WavingFlag url={guild.flagUrl} width={22} title={`${guild.name} [${guild.tag}]`} />;
}
