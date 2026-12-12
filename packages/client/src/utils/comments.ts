/** How long ago a message was written, as the design stamps it: "4M AGO". */
export function timeAgo(at: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** A message split into plain text and @mentions, which the card marks. */
export function withMentions(text: string): { text: string; mention: boolean }[] {
  return text
    .split(/(@[\w-]+)/)
    .filter(Boolean)
    .map((part) => ({ text: part, mention: /^@[\w-]+$/.test(part) }));
}

/** The initial on an author's avatar. */
export const initialOf = (author: string) => author.trim().charAt(0).toUpperCase() || "?";
