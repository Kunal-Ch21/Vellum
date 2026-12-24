// Download buttons follow the newest published GitHub release, so nothing here is edited per version.
import { useEffect, useState } from "react";
import { ArrowDownToLine, Monitor, Smartphone } from "lucide-react";

const RELEASES_PAGE = "https://github.com/Kunal-Ch21/Vellum/releases/latest";
type Asset = { name: string; size: number; browser_download_url: string; digest?: string | null };
type Latest = { tag_name: string; assets: Asset[] };
const cards = [
  {
    id: "windows",
    file: /\.exe$/i,
    eyebrow: "FOR THE BIG PICTURE",
    title: "A home on your desktop.",
    sub: "Windows 10 / 11 · 64-bit",
    label: "for Windows",
    notice:
      "The installer is not code-signed, so Windows may show a SmartScreen warning. Back up your notes before installing.",
    icon: Monitor,
  },
  {
    id: "android",
    file: /\.apk$/i,
    eyebrow: "FOR THE ON-THE-GO THOUGHT",
    title: "Ideas go where you go.",
    sub: "Android 6.0+ · APK",
    label: "Android APK",
    notice:
      "Development-signed, not from the Play Store. Export a backup first; a copy signed with a different key cannot update in place.",
    icon: Smartphone,
  },
];

export function ReleaseDownloads() {
  const [latest, setLatest] = useState<Latest | null>();
  useEffect(() => {
    fetch("https://api.github.com/repos/Kunal-Ch21/Vellum/releases/latest")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: Latest) => setLatest(data))
      .catch(() => setLatest(null));
  }, []);
  return (
    <div className="download-options">
      {cards.map(({ id, file, eyebrow, title, sub, label, notice, icon: Icon }) => {
        const asset = latest?.assets.find((a) => file.test(a.name));
        return (
          <article className="download-card" key={id}>
            <div className="platform-icon">
              <Icon size={25} />
            </div>
            <p className="site-eyebrow">{eyebrow}</p>
            <h3>{title}</h3>
            <p className="platform-sub">
              {sub}
              {asset ? ` · ${latest!.tag_name}` : ""}
            </p>
            {asset ? (
              <a className="site-button primary" href={asset.browser_download_url}>
                <ArrowDownToLine size={16} />
                Download {label}
                <span>{(asset.size / 1048576).toFixed(1)} MiB</span>
              </a>
            ) : latest === undefined ? (
              <button className="site-button primary" disabled>
                Checking downloads…
              </button>
            ) : (
              <a
                className="site-button primary"
                href={RELEASES_PAGE}
                target="_blank"
                rel="noreferrer"
              >
                See downloads on GitHub
              </a>
            )}
            <p className="download-notice">{notice}</p>
            {asset?.digest?.startsWith("sha256:") && (
              <details className="release-checksum">
                <summary>Verify SHA-256</summary>
                <code>{asset.digest.slice(7)}</code>
              </details>
            )}
          </article>
        );
      })}
    </div>
  );
}
