import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { testInlay } from "../../test/fixtures";
import { CommentCard, CommentPin } from "../Comments";

const thread = testInlay.comments[0]!;

function renderCard(withThread: boolean) {
  const props = { onPost: vi.fn(), onResolve: vi.fn(), onClose: vi.fn() };
  render(
    <>
      <CommentPin
        at={thread}
        label="Comment by Jordan"
        open
        commentId={thread.id}
        onToggle={vi.fn()}
      />
      <CommentCard
        at={thread}
        thread={withThread ? thread : null}
        commentId={thread.id}
        {...props}
      />
      <button type="button">Elsewhere</button>
    </>,
  );
  return props;
}

describe("CommentCard", () => {
  it("shows the thread with its author, time and marked mention, and focuses Reply", () => {
    renderCard(true);
    expect(screen.getByRole("dialog", { name: "Comment thread" })).toHaveTextContent("Jordan");
    expect(screen.getByText("@mara")).toHaveClass("mention");
    expect(screen.getByText(/ago/)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Reply" })).toHaveFocus();
  });

  it("sends on Enter, not on ⇧ Enter or when empty", async () => {
    const { onPost } = renderCard(true);
    await userEvent.keyboard("{Enter}");
    expect(onPost).not.toHaveBeenCalled();
    await userEvent.keyboard("Line one{Shift>}{Enter}{/Shift}two{Enter}");
    expect(onPost).toHaveBeenCalledWith("Line one\ntwo");
    expect(screen.getByRole("textbox", { name: "Reply" })).toHaveValue("");
  });

  it("resolves with the check, closes on Esc and on a press outside", async () => {
    const { onResolve, onClose } = renderCard(true);
    await userEvent.click(screen.getByRole("button", { name: "Resolve" }));
    expect(onResolve).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Comment by Jordan" }));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    screen.getByRole("textbox", { name: "Reply" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("asks for the first message on a new comment", () => {
    renderCard(false);
    expect(screen.getByRole("dialog", { name: "New comment" })).toHaveTextContent("You");
    expect(screen.getByRole("textbox", { name: "Comment" })).toHaveAttribute(
      "placeholder",
      "Add a comment…",
    );
    expect(screen.queryByRole("button", { name: "Resolve" })).toBeNull();
  });
});
