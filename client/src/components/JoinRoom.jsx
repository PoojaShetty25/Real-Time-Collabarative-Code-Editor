import React, { useState, useRef } from "react";
import { v4 as uuid } from "uuid";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";

const FEATURES = [
  {
    icon: "⚡",
    title: "Real-time Sync",
    desc: "See changes instantly as your team types. Every keystroke is synced in milliseconds across all connected users.",
  },
  {
    icon: "🌐",
    title: "Multi-Language",
    desc: "Write in JavaScript, Python, Java, or C++. Switch languages on the fly with full syntax highlighting.",
  },
  {
    icon: "▶",
    title: "Live Execution",
    desc: "Run your code directly in the browser with shared input/output. Debug together in real time.",
  },
  {
    icon: "🔗",
    title: "Instant Rooms",
    desc: "Create a room and share the ID. No sign-up, no setup — just paste the link and start coding.",
  },
  {
    icon: "🔒",
    title: "Private Sessions",
    desc: "Each room is isolated and secure. Only people with the room ID can access your coding session.",
  },
  {
    icon: "📱",
    title: "Works Everywhere",
    desc: "Built with responsive design. Code from your desktop, tablet, or any modern browser.",
  },
];

const STEPS = [
  { num: "01", title: "Create a Room", desc: "Generate a unique room ID with one click or enter an existing one to join your team." },
  { num: "02", title: "Share the Link", desc: "Copy the room ID and send it to your collaborators. They join instantly — no sign-up needed." },
  { num: "03", title: "Code Together", desc: "Write, run, and debug code in real time. All changes sync automatically across every user." },
];

const STATS = [
  { value: "4+", label: "Languages" },
  { value: "<50ms", label: "Sync Latency" },
  { value: "0", label: "Sign-ups Required" },
  { value: "∞", label: "Rooms" },
];

export default function JoinPage() {
  const navigate = useNavigate();
  const joinRef = useRef(null);
  const { theme, toggleTheme } = useTheme();

  const [roomId, setRoomId] = useState("");
  const [userName, setUserName] = useState("");
  const [error, setError] = useState("");

  const createRoom = () => {
    setRoomId(uuid());
  };

  const joinRoom = () => {
    if (!roomId.trim() || !userName.trim()) {
      setError("Room ID and Name are required");
      return;
    }
    sessionStorage.setItem("roomId", roomId);
    sessionStorage.setItem("userName", userName);
    sessionStorage.setItem("userId", uuid());
    navigate(`/room/${roomId}`);
  };

  const scrollToJoin = () => {
    joinRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="landing-page">
      {/* ── Navbar ── */}
      <nav className="landing-nav">
        <div className="nav-left">
          <span className="nav-logo">
            <span className="logo-mark">&lt;/&gt;</span>
            Edito
          </span>
        </div>

        <div className="nav-center">
          <a href="#features" className="nav-link">Features</a>
          <a href="#how-it-works" className="nav-link">How it Works</a>
          <a href="#join" className="nav-link">Get Started</a>
        </div>

        <div className="nav-right">
          <a
            href="https://github.com/Mayuurrr/Edito"
            target="_blank"
            rel="noopener noreferrer"
            className="nav-icon-link"
            title="GitHub"
          >
            <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
          </a>
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            )}
          </button>
          <button className="nav-cta" onClick={scrollToJoin}>Start Coding →</button>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="hero">
        <div className="hero-content">
          <div className="hero-badge">✨ Real-time collaborative editor</div>
          <h1 className="hero-title">
            Code together,<br />
            <span className="hero-accent">build faster.</span>
          </h1>
          <p className="hero-desc">
            A lightweight, real-time code editor built for pair programming,
            technical interviews, and team collaboration. No sign-up required —
            create a room and start writing code with your team in seconds.
          </p>
          <div className="hero-actions">
            <button className="btn-primary" onClick={scrollToJoin}>
              Start Coding →
            </button>
            <a href="#features" className="btn-ghost">Explore Features</a>
          </div>
        </div>

        <div className="hero-visual">
          <div className="code-preview">
            <div className="code-preview-bar">
              <div className="preview-dots">
                <span className="preview-dot red" />
                <span className="preview-dot yellow" />
                <span className="preview-dot green" />
              </div>
              <span className="preview-tab">main.js</span>
              <span className="preview-tab dim">styles.css</span>
            </div>
            <pre className="code-preview-body">
              <code>
{`function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1)
       + fibonacci(n - 2);
}

console.log(fibonacci(10));
// → 55`}
              </code>
            </pre>
            <div className="preview-cursor" />
            <div className="preview-collab-cursor" />
          </div>
        </div>
      </section>

      {/* ── Stats Bar ── */}
      <section className="stats-bar">
        <div className="stats-inner">
          {STATS.map((s) => (
            <div key={s.label} className="stat-item">
              <span className="stat-value">{s.value}</span>
              <span className="stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section className="features-section" id="features">
        <div className="section-header">
          <span className="section-badge">Features</span>
          <h2 className="section-title">Everything you need to collaborate</h2>
          <p className="section-desc">Built for speed and simplicity. No bloat, just the tools that matter.</p>
        </div>
        <div className="features-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature-card">
              <div className="feature-icon">{f.icon}</div>
              <h3 className="feature-title">{f.title}</h3>
              <p className="feature-desc">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── How It Works ── */}
      <section className="steps-section" id="how-it-works">
        <div className="section-header">
          <span className="section-badge">How it Works</span>
          <h2 className="section-title">Up and running in seconds</h2>
          <p className="section-desc">Three simple steps to start collaborating with your team.</p>
        </div>
        <div className="steps-row">
          {STEPS.map((s, i) => (
            <div key={s.num} className="step-card">
              <span className="step-num">{s.num}</span>
              <h3 className="step-title">{s.title}</h3>
              <p className="step-desc">{s.desc}</p>
              {i < STEPS.length - 1 && <span className="step-connector">→</span>}
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA / Join Section ── */}
      <section className="join-section" id="join" ref={joinRef}>
        <div className="join-wrapper">
          <div className="join-info">
            <h2 className="join-info-title">Ready to start coding?</h2>
            <p className="join-info-desc">
              Create a room or enter an existing Room ID to join your team.
              No account needed — just jump in and code.
            </p>
            <ul className="join-checklist">
              <li><span className="check-icon">✓</span> No sign-up or login</li>
              <li><span className="check-icon">✓</span> Instant room creation</li>
              <li><span className="check-icon">✓</span> Real-time sync across all users</li>
              <li><span className="check-icon">✓</span> Run code with shared I/O</li>
            </ul>
          </div>
          <div className="join-card enhanced spacing-fix">
            <h2 className="join-heading">Join a Room</h2>
            <p className="join-subheading">Enter a Room ID or generate a new one.</p>

            <div className="field-block">
              <label>Room ID</label>
              <div className="input-row">
                <input
                  type="text"
                  placeholder="Paste a Room ID"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                />
                <button className="btn-secondary" onClick={createRoom}>
                  Generate
                </button>
              </div>
            </div>

            <div className="field-block">
              <label>Display Name</label>
              <input
                type="text"
                placeholder="What should others call you?"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && joinRoom()}
              />
            </div>

            {error && <p className="error-msg">{error}</p>}

            <button className="btn-primary full-width" onClick={joinRoom}>
              Enter Room →
            </button>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="landing-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <span className="footer-logo">
              <span className="logo-mark">&lt;/&gt;</span>
              Edito
            </span>
            <p className="footer-tagline">
              A lightweight, real-time collaborative code editor for developers.
              Pair program, conduct interviews, and teach — all from the browser.
            </p>
            <div className="footer-socials">
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="footer-social-link" title="GitHub">
                <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                </svg>
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="footer-social-link" title="Twitter">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>
          </div>

          <div className="footer-col">
            <h4 className="footer-col-title">Product</h4>
            <a href="#features" className="footer-link">Features</a>
            <a href="#how-it-works" className="footer-link">How it Works</a>
            <a href="#join" className="footer-link">Get Started</a>
          </div>

          <div className="footer-col">
            <h4 className="footer-col-title">Developers</h4>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="footer-link">GitHub</a>
            <a href="#" className="footer-link">Documentation</a>
            <a href="#" className="footer-link">API Reference</a>
          </div>

          <div className="footer-col">
            <h4 className="footer-col-title">Resources</h4>
            <a href="#" className="footer-link">Blog</a>
            <a href="#" className="footer-link">Changelog</a>
            <a href="#" className="footer-link">Support</a>
          </div>
        </div>

        <div className="footer-bottom">
          <span className="footer-copy">© {new Date().getFullYear()} Edito. All rights reserved.</span>
          <div className="footer-legal">
            <a href="#" className="footer-link-sm">Privacy Policy</a>
            <span className="footer-sep">·</span>
            <a href="#" className="footer-link-sm">Terms of Service</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
