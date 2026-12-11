/**
 * The status in a tile header. At rest it is a plain mono label in ink-2;
 * states that need attention become a pill on --veil, with the hue on the text only
 * (accent for refining, signal for needs you).
 */
export function TileStatus({
  label,
  tone = "rest",
  pulse = false,
}: {
  label: string;
  tone?: "rest" | "ink" | "accent" | "signal";
  pulse?: boolean;
}) {
  if (tone === "rest") return <span className="status">{label}</span>;
  return (
    <span className={`tag tag-${tone}`}>
      {pulse && <span className="tag-dot" aria-hidden />}
      {label}
    </span>
  );
}
