import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StructuredBlockEditor } from "@/components/blocks/StructuredBlocks";
import { makeDiagram, diagramSvg, diagramNodeGeometry } from "@/lib/structured";
afterEach(cleanup);
function setup(kind: "algorithm" | "tree" | "graph" = "algorithm") {
  const b = makeDiagram(kind),
    save = vi.fn();
  render(<StructuredBlockEditor block={b} onChange={save} />);
  fireEvent.click(screen.getByText("Edit structure"));
  const canvas = screen.getByRole("group", { name: "Interactive diagram canvas" });
  const node = (i = 0) => canvas.querySelectorAll("[data-node-id]")[i]!;
  const edge = (i = 0) => canvas.querySelectorAll("[data-edge-id]")[i]!;
  return { b, save, canvas, node, edge };
}
describe("diagram workshop", () => {
  it("exposes four editor-only connection handles per node", () => {
    const b = makeDiagram("algorithm");
    expect((diagramSvg(b, { zoom: 1, x: 0, y: 0 }).match(/data-port-side=/g) || []).length).toBe(
      12,
    );
    expect(diagramSvg(b)).not.toContain("data-port=");
  });
  it("uses shared geometry to keep scaled nodes and preview anchors in bounds", () => {
    const b = makeDiagram("algorithm");
    b.appearance!.scale = 1.5;
    const g = diagramNodeGeometry(b, { ...b.nodes[0]!, x: 0, y: 900 });
    expect(g.x).toBe(98);
    expect(g.y).toBe(b.height - 51.5);
  });
  it("right click duplicates a node; undo and redo keep the draft reversible", () => {
    const { node, canvas } = setup();
    fireEvent.contextMenu(node(), { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate node" }));
    expect(canvas.querySelectorAll("[data-node-id]")).toHaveLength(4);
    expect(screen.getByLabelText("Node label")).toHaveValue("Start copy");
    fireEvent.click(screen.getByRole("button", { name: "Undo diagram change" }));
    expect(canvas.querySelectorAll("[data-node-id]")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Redo diagram change" }));
    expect(canvas.querySelectorAll("[data-node-id]")).toHaveLength(4);
  });
  it("deletes a node and its attached lines without changing the saved block until Apply", () => {
    const { node, canvas, save, b } = setup();
    fireEvent.contextMenu(node(1), { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete node" }));
    expect(canvas.querySelectorAll("[data-node-id]")).toHaveLength(2);
    expect(canvas.querySelectorAll("[data-edge-id]")).toHaveLength(0);
    expect(save).not.toHaveBeenCalled();
    expect(b.nodes).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Apply changes" }));
    expect(save.mock.calls[0]![0].nodes).toHaveLength(2);
  });
  it("a connection has a direct context-menu removal action and can be restored", () => {
    const { edge, canvas } = setup();
    fireEvent.contextMenu(edge(), { clientX: 120, clientY: 110 });
    expect(screen.getByRole("menuitem", { name: "Edit connection" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete connection" }));
    expect(canvas.querySelectorAll("[data-edge-id]")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Undo diagram change" }));
    expect(canvas.querySelectorAll("[data-edge-id]")).toHaveLength(2);
  });
  it("Delete on a focused line removes that line, not the previously selected node", () => {
    const { edge, canvas } = setup();
    fireEvent.keyDown(edge(), { key: "Delete" });
    expect(canvas.querySelectorAll("[data-node-id]")).toHaveLength(3);
    expect(canvas.querySelectorAll("[data-edge-id]")).toHaveLength(1);
  });
  it("Escape dismisses the context menu, not the editor dialog", () => {
    const { node } = setup();
    fireEvent.contextMenu(node(), { clientX: 100, clientY: 100 });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Edit Algorithm" })).toBeTruthy();
  });
  it("tree edge removal explains and confirms subtree deletion", () => {
    const { edge, canvas } = setup("tree");
    fireEvent.contextMenu(edge(), { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete branch" }));
    expect(canvas.querySelectorAll("[data-node-id]")).toHaveLength(2);
    fireEvent.contextMenu(canvas.querySelector("[data-node-id]")!, { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete node / branch" }));
    expect(screen.getByRole("dialog", { name: "Delete branch?" })).toBeTruthy();
    fireEvent.click(screen.getByText("Keep draft"));
    expect(canvas.querySelectorAll("[data-node-id]")).toHaveLength(2);
  });
  it("uses a portaled, keyboard-operable shape dropdown without closing the editor", () => {
    setup();
    const trigger = screen.getByLabelText("Block shape");
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "decision" }));
    expect(trigger).toHaveTextContent("decision");
    expect(screen.getByRole("dialog", { name: "Edit Algorithm" })).toBeTruthy();
  });
  it("adds a child to the right-clicked tree node rather than the old selection", () => {
    const { b, node, save } = setup("tree");
    fireEvent.contextMenu(node(2), { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Add child" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply changes" }));
    expect(save.mock.calls[0]![0].nodes.at(-1).parentId).toBe(b.nodes[2]!.id);
  });
  it("rejects duplicate connections and never adds the same edge twice", () => {
    const { node, canvas } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Connect nodes" }));
    fireEvent.keyDown(node(0), { key: "Enter" });
    fireEvent.keyDown(node(1), { key: "Enter" });
    expect(canvas.querySelectorAll("[data-edge-id]")).toHaveLength(2);
    expect(screen.getByRole("alert")).toHaveTextContent("already connected");
  });
});
