/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
const fs = require("node:fs/promises"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { spawn } = require("node:child_process");
const BUILD = 2026120507;
module.exports = ({ app, ipcMain, dialog, trusted }) => {
  let release = null,
    downloaded = null,
    phase = "idle",
    message = "",
    busy = false;
  const pref = path.join(app.getPath("userData"), "updates.json");
  let automatic = false;
  fs.readFile(pref, "utf8")
    .then((s) => (automatic = !!JSON.parse(s).automatic))
    .catch(() => {});
  const allowed = (url) => {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname === "github.com" &&
      u.pathname.startsWith("/Kunal-Ch21/Vellum/releases/download/")
    );
  };
  async function check() {
    if (busy) return;
    busy = true;
    phase = "checking";
    message = "Checking Vellum releases…";
    try {
      const response = await fetch(
        "https://api.github.com/repos/Kunal-Ch21/Vellum/releases?per_page=20",
        { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(20000) },
      );
      if (!response.ok) throw Error("Release server returned " + response.status);
      const releases = await response.json();
      const candidate = releases
        .filter((r) => !r.draft && !r.prerelease)
        .flatMap((r) => r.assets ?? [])
        .find((a) => a.name === "update.json");
      if (!candidate)
        throw Error("No update manifest is published yet. Your current notes are unaffected.");
      if (!allowed(candidate.browser_download_url)) throw Error("Untrusted manifest URL");
      const manifestResponse = await fetch(candidate.browser_download_url, {
        signal: AbortSignal.timeout(20000),
      });
      if (!manifestResponse.ok) throw Error("Update manifest is unavailable.");
      const document = await manifestResponse.json();
      const m = { ...document, ...document.windows };
      if (
        !/^\d+\.\d+\.\d+$/.test(m.version) ||
        !Number.isSafeInteger(m.build) ||
        !allowed(m.url) ||
        !/^Vellum-.*\.exe$/.test(path.basename(new URL(m.url).pathname)) ||
        !/^[a-f0-9]{64}$/.test(m.sha256) ||
        !Number.isSafeInteger(m.bytes) ||
        m.bytes < 1000000 ||
        m.bytes > 500000000
      )
        throw Error("Update manifest failed validation");
      release = m;
      phase = m.build > BUILD ? "available" : "current";
      message =
        phase === "available"
          ? "A newer verified-source build is available."
          : "You have the latest published build.";
    } catch (e) {
      phase = "error";
      message = e.message;
    } finally {
      busy = false;
    }
  }
  ipcMain.handle("vellum-updates", async (event, action) => {
    if (!trusted(event)) throw Error("Untrusted window");
    if (action === "status") return { phase, message, automatic, build: BUILD };
    if (action === "toggle") {
      automatic = !automatic;
      await fs.writeFile(pref, JSON.stringify({ automatic }));
    } else if (action === "check") await check();
    else if (action === "install") {
      if (busy) throw Error("An update is already running.");
      if (process.platform !== "win32")
        throw Error("Automatic installation is supported by the Windows package only.");
      if (!release || release.build <= BUILD) throw Error("Check for an available update first.");
      busy = true;
      try {
        phase = "downloading";
        message = "Downloading update…";
        const response = await fetch(release.url, { signal: AbortSignal.timeout(180000) });
        if (!response.ok) throw Error("Update download failed");
        const chunks = [];
        let bytes = 0;
        for await (const chunk of response.body) {
          bytes += chunk.length;
          if (bytes > release.bytes) throw Error("Update is larger than its declared size.");
          chunks.push(chunk);
        }
        const data = Buffer.concat(chunks);
        if (
          data.length !== release.bytes ||
          crypto.createHash("sha256").update(data).digest("hex") !== release.sha256
        )
          throw Error("Update verification failed. Nothing was installed.");
        downloaded = path.join(app.getPath("temp"), "Vellum-verified-update.exe");
        await fs.writeFile(downloaded, data);
        phase = "ready";
        message = "Verified. Ready to install and restart.";
        const answer = await dialog.showMessageBox({
          type: "question",
          title: "Install Vellum update?",
          message: "Save your work, install the verified update and restart Vellum?",
          buttons: ["Cancel", "Install and restart"],
          defaultId: 0,
          cancelId: 0,
        });
        if (answer.response === 1) {
          await event.sender.executeJavaScript("window.vellumFlush()");
          spawn(downloaded, ["/S", "--force-run"], { detached: true, stdio: "ignore" }).unref();
          app.quit();
        }
      } catch (e) {
        phase = "error";
        message = e.message;
      } finally {
        busy = false;
      }
    } else if (action !== "toggle") throw Error("Unsupported update action");
    return { phase, message, automatic, build: BUILD };
  });
  setTimeout(async () => {
    if (automatic) await check();
  }, 10000);
};
