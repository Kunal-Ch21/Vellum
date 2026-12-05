'use client';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Folder,
  FolderOpen,
  Monitor,
  Link2,
  Grid2X2,
  FileText,
  X,
  Minus,
  Sparkles,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { themes } from '@/components/Modals';
export default function InstallerPreview() {
  const [step, setStep] = useState(0),
    [path, setPath] = useState('C:\\Program Files\\Vellum'),
    [theme, setTheme] = useState('paper'),
    [assoc, setAssoc] = useState(true),
    [desktop, setDesktop] = useState(true),
    [start, setStart] = useState(true),
    [progress, setProgress] = useState(0);
  const install = () => {
    setStep(2);
    let p = 0;
    const t = setInterval(() => {
      p += 10;
      setProgress(p);
      if (p >= 100) {
        clearInterval(t);
        setStep(3);
      }
    }, 130);
  };
  return (
    <main className="installer-page">
      <a href="/" className="installer-back">
        <ArrowLeft size={14} /> Back to the studio
      </a>
      <div className="installer-demo-label">
        <span /> WINDOWS SETUP · INTERACTIVE DESIGN PREVIEW
      </div>
      <section className="installer-window">
        <div className="installer-titlebar">
          <span>
            <img src="/vellum-logo.webp" alt="" /> Vellum Setup
          </span>
          <div>
            <Minus size={13} />
            <X size={14} />
          </div>
        </div>
        <div className="installer-interior">
          <aside className="installer-sidebar">
            <div className="installer-logo">
              <img src="/vellum-logo.webp" alt="Vellum" />
              <span>vellum.</span>
            </div>
            <div className="installer-story">
              <span>
                A LITTLE SPACE.
                <br />
                BIG POSSIBILITIES.
              </span>
              <h1>
                Make room
                <br />
                for your
                <br />
                <em>next idea.</em>
              </h1>
              <p>
                A quieter place to think,
                <br />
                create, and connect the dots.
              </p>
            </div>
            <div className="installer-graphic">
              <svg viewBox="0 0 250 140" fill="none">
                <path
                  d="M0 100C50 100 60 10 120 25S180 170 250 55"
                  stroke="#98bca9"
                  strokeWidth="1.2"
                />
                <path
                  d="M0 120C50 120 60 30 120 45S180 190 250 75"
                  stroke="#98bca9"
                  strokeWidth=".5"
                  opacity=".5"
                />
                <circle cx="120" cy="25" r="4" fill="#e9e8d3" />
                <path
                  d="M120 25V140M0 100H250"
                  stroke="#98bca9"
                  opacity=".2"
                  strokeDasharray="4 5"
                />
              </svg>
            </div>
            <div className="installer-private">
              <ShieldCheck size={14} />
              <span>Local-first. Always yours.</span>
            </div>
          </aside>
          <div className="installer-main">
            <div className="installer-steps">
              {['Welcome', 'Make it yours', 'Settle in'].map((s, i) => (
                <span key={s} className={step >= i ? 'active' : ''}>
                  <i>{step > i ? <Check size={10} /> : i + 1}</i>
                  {s}
                  {i < 2 && <b />}
                </span>
              ))}
            </div>
            {step === 0 && (
              <div className="installer-step-body">
                <span className="installer-sparkle">
                  <Sparkles size={25} />
                </span>
                <h2>
                  A fresh space
                  <br />
                  for a curious mind.
                </h2>
                <p>
                  Meet Vellum. Your notes, code, data, and big ideas — beautifully together. And
                  entirely on your device.
                </p>
                <div className="installer-features">
                  <span>
                    <FileText size={17} />
                    <div>
                      <strong>More than words</strong>
                      <small>Rich notes, live charts, and interactive math.</small>
                    </div>
                  </span>
                  <span>
                    <ShieldCheck size={17} />
                    <div>
                      <strong>Private by design</strong>
                      <small>No accounts. No cloud. Just your ideas.</small>
                    </div>
                  </span>
                  <span>
                    <Monitor size={17} />
                    <div>
                      <strong>Right at home on Windows</strong>
                      <small>Fast, offline-ready, and made for your desktop.</small>
                    </div>
                  </span>
                </div>
                <div className="installer-version">
                  VERSION 1.0.0 <i /> WINDOWS 10 & 11 <i /> 64-BIT
                </div>
              </div>
            )}
            {step === 1 && (
              <div className="installer-step-body installer-customize">
                <h2>
                  Make yourself
                  <br />
                  at home.
                </h2>
                <p>A few little details, just the way you like them.</p>
                <label className="field-label">WHERE YOUR IDEAS WILL LIVE</label>
                <div className="install-path">
                  <Folder size={15} />
                  <input
                    aria-label="Install directory preview"
                    value={path}
                    onChange={(e) => setPath(e.target.value)}
                  />
                  <FolderOpen size={14} />
                </div>
                <div className="installer-checkboxes">
                  <label>
                    <input
                      type="checkbox"
                      checked={assoc}
                      onChange={(e) => setAssoc(e.target.checked)}
                    />
                    <Link2 size={14} /> Open .vlm files with Vellum
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={desktop}
                      onChange={(e) => setDesktop(e.target.checked)}
                    />
                    <Monitor size={14} /> Create a Desktop shortcut
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={start}
                      onChange={(e) => setStart(e.target.checked)}
                    />
                    <Grid2X2 size={14} /> Add to the Start Menu
                  </label>
                </div>
                <label className="field-label">SET THE MOOD</label>
                <div className="installer-themes">
                  {themes.map((t) => (
                    <button
                      className={theme === t.id ? 'selected' : ''}
                      key={t.id}
                      onClick={() => setTheme(t.id)}
                    >
                      <span style={{ background: t.bg, color: t.ink }}>
                        Aa{theme === t.id && <Check size={11} />}
                      </span>
                      <small>{t.name}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {step === 2 && (
              <div className="installer-step-body installer-progress">
                <img src="/vellum-logo.webp" alt="Vellum" />
                <h2>
                  A little space.
                  <br />
                  Nearly yours.
                </h2>
                <p>Getting everything ready for your next big idea.</p>
                <div className="installer-progress-track">
                  <span style={{ width: `${progress}%` }} />
                </div>
                <small>Previewing installation… {progress}%</small>
              </div>
            )}
            {step === 3 && (
              <div className="installer-step-body installer-progress">
                <span className="install-complete">
                  <CheckCircle2 size={38} />
                </span>
                <h2>
                  You’re right
                  <br />
                  where you belong.
                </h2>
                <p>
                  The setup preview is complete. The actual Windows installer is built with{' '}
                  <code>npm run dist:win</code>.
                </p>
                <div className="install-summary">
                  <span>THE DETAILS</span>
                  <p>
                    {path}
                    <br />
                    {themes.find((t) => t.id === theme)?.name}
                    {assoc ? ' · .vlm associated' : ''}
                    <br />
                    {desktop ? 'Desktop shortcut' : ''}
                    {start ? ' · Start Menu shortcut' : ''}
                  </p>
                </div>
              </div>
            )}
            <div className="installer-bottom">
              <span>
                {step === 0
                  ? 'By continuing, you agree to a little more curiosity.'
                  : step === 3
                    ? 'Your ideas are in good company.'
                    : 'Browser preview · No system changes'}
              </span>
              <div>
                {step === 1 && (
                  <button className="secondary-button" onClick={() => setStep(0)}>
                    <ArrowLeft size={12} /> Back
                  </button>
                )}
                {step === 0 && (
                  <button className="primary-button" onClick={() => setStep(1)}>
                    Let’s begin <ArrowRight size={13} />
                  </button>
                )}
                {step === 1 && (
                  <button className="primary-button" disabled={!path.trim()} onClick={install}>
                    Preview install <ArrowRight size={13} />
                  </button>
                )}
                {step === 3 && (
                  <a className="primary-button" href="/">
                    Open Vellum <ArrowUpRightIcon />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      <p className="installer-disclaimer">
        <ShieldCheck size={12} /> This is a browser preview of the Windows setup experience. Nothing
        is installed.
      </p>
    </main>
  );
}
function ArrowUpRightIcon() {
  return <ExternalLink size={13} />;
}
