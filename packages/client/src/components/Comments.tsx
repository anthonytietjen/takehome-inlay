import type { Comment } from "@inlay/shared";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { initialOf, timeAgo, withMentions } from "../utils/comments";

/** Who writes comments here. The app is single-user, so there's no sign-in to name you. */
export const ME = "You";

/**
 * A comment pin (spec 10): the 14px silver bead at a canvas point. It keeps its size
 * at all zoom levels, so it stays findable from Blueprint.
 */
export function CommentPin({
  at,
  label,
  open,
  commentId,
  onToggle,
}: {
  at: { x: number; y: number };
  label: string;
  open: boolean;
  commentId: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="comment-pin"
      aria-label={label}
      aria-expanded={open}
      data-comment-id={commentId}
      style={{ left: at.x, top: at.y }}
      onClick={onToggle}
    />
  );
}

/**
 * A comment thread's card (spec 10), beside its pin: each message with its avatar,
 * author and time, @mentions marked, and a Reply field. The first message's check
 * resolves the thread. With no thread yet, it's a new comment waiting for its first
 * message. Enter sends, ⇧ Enter starts a new line, Esc closes.
 */
export function CommentCard({
  at,
  thread,
  commentId,
  onPost,
  onResolve,
  onClose,
}: {
  at: { x: number; y: number };
  /** Null for a new comment that has no message yet. */
  thread: Comment | null;
  commentId: string;
  onPost: (text: string) => void;
  onResolve: () => void;
  onClose: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // A press outside the card (other than on its own pin) closes it.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (card.current?.contains(target)) return;
      if (target.closest?.(`[data-comment-id="${CSS.escape(commentId)}"]`)) return;
      onClose();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [commentId, onClose]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const message = text.trim();
      if (!message) return;
      onPost(message);
      setText("");
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  const name = thread ? "Comment thread" : "New comment";
  return (
    <div
      ref={card}
      className="comment-card"
      role="dialog"
      aria-label={name}
      style={{ left: at.x, top: at.y }}
    >
      {thread ? (
        thread.messages.map((m, i) => (
          <div key={m.id} className="comment-message">
            <div className="comment-head">
              <span className="comment-avatar" aria-hidden>
                {initialOf(m.author)}
              </span>
              <span className="comment-author">{m.author}</span>
              <span className="mono-label muted">{timeAgo(m.at, now)}</span>
              {i === 0 && (
                <button
                  type="button"
                  className="comment-resolve"
                  aria-label="Resolve"
                  title="Resolve"
                  onClick={onResolve}
                >
                  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
                    <path
                      d="M2.5 7.5L5.5 10.5L11.5 3.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}
            </div>
            <p className="comment-text">
              {withMentions(m.text).map((part, j) =>
                part.mention ? (
                  <span key={j} className="mention">
                    {part.text}
                  </span>
                ) : (
                  part.text
                ),
              )}
            </p>
          </div>
        ))
      ) : (
        <div className="comment-head">
          <span className="comment-avatar" aria-hidden>
            {initialOf(ME)}
          </span>
          <span className="comment-author">{ME}</span>
        </div>
      )}
      <div className="comment-reply">
        <textarea
          ref={field}
          rows={1}
          aria-label={thread ? "Reply" : "Comment"}
          placeholder={thread ? "Reply…" : "Add a comment…"}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
    </div>
  );
}
