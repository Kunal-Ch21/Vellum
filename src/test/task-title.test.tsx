/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const platform = vi.hoisted(() => ({ android: false }));
vi.mock("@/lib/android-storage", () => ({ isAndroidApp: () => platform.android }));
vi.mock("@/components/blocks/BlockStack", () => ({ BlockStackEditor: () => null }));
vi.mock("@/components/board/TaskFind", () => ({ TaskFind: () => null }));
vi.mock("@/components/board/TagPicker", () => ({ TagPicker: () => null }));
vi.mock("@/components/board/Modal", () => ({
  Modal: ({ children, footer }: { children: ReactNode; footer: ReactNode }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
import { TaskModal } from "@/components/board/TaskModal";
import type { Task } from "@/types/board";
afterEach(cleanup);
for (const android of [false, true])
  describe(android ? "Android title rule" : "Website/Windows title rule", () => {
    it.each([false, true])(
      "disables whitespace title in %s-edit mode and enables a meaningful title",
      (edit) => {
        platform.android = android;
        const save = vi.fn(),
          task = edit
            ? ({
                id: "1",
                title: "Original",
                status: "todo",
                priority: "medium",
                blocks: [],
                tags: [],
                due: "",
                deleted: false,
                deletedAt: null,
              } as Task)
            : null;
        render(
          <TaskModal
            task={task}
            defaultStatus="todo"
            allTags={[]}
            onAddTag={(tag) => ({ tag, exists: false })}
            onSave={save}
            onClose={() => {}}
          />,
        );
        const input = screen.getByPlaceholderText(android ? "Note title" : "What needs doing?"),
          button = screen.getByRole("button", { name: edit ? "Save changes" : "Create note" });
        if (edit) expect(button).toBeEnabled();
        else expect(button).toBeDisabled();
        fireEvent.change(input, { target: { value: " \t  " } });
        expect(button).toBeDisabled();
        fireEvent.keyDown(input, { key: "Enter" });
        expect(save).not.toHaveBeenCalled();
        fireEvent.change(input, { target: { value: "  Meaningful  " } });
        expect(button).toBeEnabled();
        fireEvent.click(button);
        expect(save).toHaveBeenCalledWith(expect.objectContaining({ title: "Meaningful" }));
      },
    );
  });
