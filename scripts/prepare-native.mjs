/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { cp, rm, readFile, writeFile } from "node:fs/promises";
await rm("native-web", { recursive: true, force: true });
await cp("dist", "native-web", {
  recursive: true,
  filter: (p) => !p.includes("/downloads") && !p.includes("/screenshots"),
});
let html = await readFile("native-web/index.html", "utf8");
html = html.replace(
  "<head>",
  '<head><script>if(location.pathname==="/")history.replaceState(null,"","/app");</script>',
);
await writeFile("native-web/index.html", html);

await rm("desktop/native-web", { recursive: true, force: true });
await cp("native-web", "desktop/native-web", { recursive: true });
await cp("public/icon-512.png", "desktop/icon-512.png");
