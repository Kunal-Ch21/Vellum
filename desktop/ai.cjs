// API keys are encrypted by the OS. A key goes back to the page only when its owner asks to see it.
const fs = require("node:fs"),
  path = require("node:path");
module.exports = ({ app, ipcMain, safeStorage, net, trusted }) => {
  const { clipboard } = require("electron");
  const file = () => path.join(app.getPath("userData"), "ai-keys.json");
  const load = () => {
    try {
      return JSON.parse(fs.readFileSync(file(), "utf8"));
    } catch {
      return {};
    }
  };
  const allowed = (value) => {
    const url = new URL(value);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (url.username || url.password || !(url.protocol === "https:" || (url.protocol === "http:" && local)))
      throw new Error("That API address is not allowed.");
    return url.href.replace(/\/+$/, "");
  };
  ipcMain.handle("vellum-ai", async (event, action, data) => {
    if (!trusted(event)) throw new Error("Untrusted caller.");
    if (action === "copy") {
      clipboard.writeText(String(data?.text ?? "").slice(0, 5_000_000));
      return true;
    }
    const id = String(data?.id ?? "");
    if (!/^[\w-]{1,64}$/.test(id)) throw new Error("Invalid API id.");
    const keys = load();
    if (action === "removeKey") {
      delete keys[id];
      fs.writeFileSync(file(), JSON.stringify(keys));
      return;
    }
    if (action === "revealKey") {
      const stored = keys[id];
      return stored ? safeStorage.decryptString(Buffer.from(stored.key, "base64")) : "";
    }
    if (action === "imageSearch") {
      const saved = keys[id];
      if (!saved || saved.base !== "https://api.search.brave.com/res/v1") throw new Error("No picture search key.");
      const query = encodeURIComponent(String(data.query).slice(0, 200));
      const count = Math.min(30, Math.max(1, Number(data.count) || 1));
      // Strict safe search is fixed here and cannot be turned off from the page.
      const found = await net.fetch(`${saved.base}/images/search?safesearch=strict&count=${count}&q=${query}`, {
        headers: { "X-Subscription-Token": safeStorage.decryptString(Buffer.from(saved.key, "base64")) },
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      return { status: found.status, body: (await found.text()).slice(0, 500000) };
    }
    const base = allowed(String(data.baseUrl));
    if (action === "saveKey") {
      if (!safeStorage.isEncryptionAvailable()) throw new Error("Secure storage is unavailable.");
      keys[id] = { base, key: safeStorage.encryptString(String(data.key)).toString("base64") };
      fs.writeFileSync(file(), JSON.stringify(keys));
      return;
    }
    if (action !== "chat" || typeof data.body !== "string" || data.body.length > 200000)
      throw new Error("Invalid request.");
    const saved = keys[id];
    // A key is only ever sent to the address it was saved for.
    if (saved && saved.base !== base) throw new Error("The address changed. Enter the key again.");
    const headers = { "Content-Type": "application/json" };
    if (saved) headers.Authorization = "Bearer " + safeStorage.decryptString(Buffer.from(saved.key, "base64"));
    const response = await net.fetch(base + "/chat/completions", {
      method: "POST",
      headers,
      body: data.body,
      redirect: "error",
      signal: AbortSignal.timeout(90000),
    });
    return { status: response.status, body: (await response.text()).slice(0, 500000) };
  });
};
