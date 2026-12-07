/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, it, expect, vi } from "vitest";
import { revealMenuItem, menuOwnsKeyboard } from "@/lib/menu-navigation";
function fixture(y: number, height = 30) {
  const menu = document.createElement("div"),
    item = document.createElement("button");
  menu.append(item);
  document.body.append(menu);
  Object.defineProperty(menu, "clientHeight", { value: 100 });
  menu.getBoundingClientRect = () => ({ top: 100, bottom: 200, height: 100 }) as DOMRect;
  item.getBoundingClientRect = () => ({ top: y, bottom: y + height, height }) as DOMRect;
  return { menu, item };
}
describe("menu navigation owns only its scroll and keys", () => {
  it("reveals lower options by changing only menu scrollTop", () => {
    const { menu, item } = fixture(220);
    const spy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    revealMenuItem(menu, item);
    expect(menu.scrollTop).toBe(50);
    expect(spy).not.toHaveBeenCalled();
    menu.remove();
    spy.mockRestore();
  });
  it("reveals upper options without scrolling ancestors", () => {
    const { menu, item } = fixture(80);
    menu.scrollTop = 120;
    revealMenuItem(menu, item);
    expect(menu.scrollTop).toBe(100);
    menu.remove();
  });
  it("leaves an already visible option untouched and tolerates empty lists", () => {
    const { menu, item } = fixture(120);
    menu.scrollTop = 24;
    revealMenuItem(menu, item);
    expect(menu.scrollTop).toBe(24);
    expect(() => revealMenuItem(null, null)).not.toThrow();
    menu.remove();
  });
  it("suppresses global navigation for prevented events and open listboxes", () => {
    const e = new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true });
    e.preventDefault();
    expect(menuOwnsKeyboard(e)).toBe(true);
    const menu = document.createElement("div");
    menu.setAttribute("role", "listbox");
    document.body.append(menu);
    expect(menuOwnsKeyboard(new KeyboardEvent("keydown", { key: "ArrowDown" }))).toBe(true);
    menu.remove();
  });
});
