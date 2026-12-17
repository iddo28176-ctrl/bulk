/** Profile picture, or the first letter of the name on the user's color. */
export default function Avatar({
  name,
  color,
  url,
  size = 32,
}: {
  name: string;
  color: string;
  url: string | null;
  size?: number;
}) {
  const style = { width: size, height: size, borderColor: color };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="avatar" src={url} alt="" style={style} width={size} height={size} />;
  }
  const letter = Array.from(name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <span className="avatar initials" style={{ ...style, background: color, fontSize: size * 0.45 }} aria-hidden>
      {letter}
    </span>
  );
}
