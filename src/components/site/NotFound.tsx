import { useEffect, useState } from "react";
import { ArrowUpRight, ArrowLeft, Home, Radio, Stars, Plus } from "lucide-react";
import { SiteShell } from "./SiteShell";
export function NotFound() {
  const [signals, setSignals] = useState(0);
  useEffect(() => {
    document.title = "404 — A loose thread · Vellum";
  }, []);
  return (
    <SiteShell>
      <main id="main-content" className="not-found">
        <div className="pixel-mesh mesh-left" />
        <div className="pixel-mesh mesh-right" />
        <div className="not-found-top">
          <span>VELLUM / AN UNWRITTEN PAGE</span>
          <span>
            <i />
            YOUR IDEAS ARE STILL HERE
          </span>
        </div>
        <div className="error-badge">
          <Radio size={12} />
          ERROR 404 <span>/</span> THREAD NOT FOUND
        </div>
        <div className="error-visual">
          <span className="error-four first">4</span>
          <button
            className="error-portal"
            onClick={() => setSignals((s) => s + 1)}
            aria-label="Send a signal into the constellation"
            style={{ "--signal-turn": `${signals * 35}deg` } as React.CSSProperties}
          >
            <div className="portal-orbit" />
            <div className="portal-orbit inner" />
            <Stars size={33} />
            <i />
            <i />
            <i />
          </button>
          <span className="error-four last">4</span>
          <span className="error-coordinate coordinate-one">
            X: 04.04
            <br />
            Y: STILL EXPLORING
          </span>
          <span className="error-coordinate coordinate-two">
            NO PAGE.
            <br />
            PLENTY OF POSSIBILITY.
          </span>
          <Plus className="error-star star-one" size={17} />
          <Plus className="error-star star-two" size={13} />
          <Plus className="error-star star-three" size={21} />
        </div>
        <p className="site-eyebrow">A LOOSE THREAD. NOT A LOST IDEA.</p>
        <h1>
          A little <em>off the page.</em>
        </h1>
        <p className="error-description">
          This page wandered beyond the margins.
          <br />
          Let’s get you back to somewhere with a little more substance.
        </p>
        <div className="error-actions">
          <a href="/" className="site-button primary">
            <Home size={15} />
            Back to home <ArrowUpRight size={15} />
          </a>
          <button className="site-button secondary" onClick={() => setSignals((s) => s + 1)}>
            <Radio size={15} />
            Send a signal
          </button>
        </div>
        <p className="signal-response" aria-live="polite">
          {signals
            ? [
                "Signal received. A fresh page is waiting for you.",
                "Still here. Even the margins have room for you.",
                "Connection found: you, and your next idea.",
              ][(signals - 1) % 3]
            : "↳ or tap the constellation. there’s always a little light."}
        </p>
        <div className="error-bottom">
          <div>
            <span>REQUESTED PAGE</span>
            <code>{typeof window === "undefined" ? "/404" : window.location.pathname}</code>
          </div>
          <div>
            <span>THE GOOD NEWS</span>
            <p>Your local workspace hasn’t gone anywhere.</p>
          </div>
          <a href="/app">
            <ArrowLeft size={13} />
            Back to your canvas
          </a>
        </div>
      </main>
    </SiteShell>
  );
}
