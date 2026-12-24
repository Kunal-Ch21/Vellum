import { describe, expect, it } from "vitest";
import { listKey } from "@/lib/list-keys";
import { importFromChats, loadStats } from "@/lib/ai/stats";

const press = (key: string, shiftKey = false) => ({
  key,
  shiftKey,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
});

describe("lists carry on", () => {
  it("continues, numbers, ends and indents", () => {
    expect(listKey("- a", 3, 3, press("Enter"))).toEqual({ text: "- a\n- ", at: 6 });
    expect(listKey("9. a", 4, 4, press("Enter"))?.text).toBe("9. a\n10. ");
    expect(listKey("- a\n- ", 6, 6, press("Enter"))).toEqual({ text: "- a\n", at: 4 });
    expect(listKey("- a", 3, 3, press("Tab"))?.text).toBe("  - a");
    expect(listKey("- a", 3, 3, press("Tab", true))).toBeNull();
    expect(listKey("plain", 5, 5, press("Enter"))).toBeNull();
    expect(listKey("- a", 0, 0, press("Enter"))).toBeNull();
  });
});

describe("earlier requests in statistics", () => {
  it("are added from saved chats once", () => {
    localStorage.clear();
    const chats = [
      {
        updated: Date.now(),
        messages: [{ role: "ai", from: "Groq", info: "2s · 1,234 tokens · $0.002" }],
      },
    ];
    importFromChats(chats, [{ id: "g", name: "Groq" }]);
    importFromChats(chats, []);
    expect(loadStats()).toMatchObject([
      { id: "g", name: "Groq", requests: 1, tokens: 1234, cost: 0.002 },
    ]);
  });
});
