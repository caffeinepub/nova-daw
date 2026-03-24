import { useEffect, useRef } from "react";

interface LandingPageProps {
  onLaunch: () => void;
}

const WINDOW_DOTS = [
  { color: "oklch(0.63 0.19 22)", key: "dot-coral" },
  { color: "oklch(0.82 0.15 87)", key: "dot-amber" },
  { color: "oklch(0.7 0.18 145)", key: "dot-green" },
];

const MINI_TRACKS = [
  {
    label: "KICK",
    color: "oklch(0.52 0.22 283)",
    clips: [0.08, 0.32, 0.56, 0.8],
  },
  { label: "SNARE", color: "oklch(0.74 0.1 204)", clips: [0.2, 0.44, 0.68] },
  {
    label: "HI-HAT",
    color: "oklch(0.67 0.16 288)",
    clips: [0.05, 0.28, 0.52, 0.76],
  },
  { label: "BASS", color: "oklch(0.63 0.19 22)", clips: [0.1, 0.6] },
];

const FEATURES = [
  {
    icon: "\u26a1",
    color: "oklch(var(--nova-amber))",
    glow: "oklch(0.82 0.15 87 / 0.15)",
    title: "Zero-Latency Playback",
    desc: "Every knob, fader, and clip triggers audio instantly via the Web Audio API.",
  },
  {
    icon: "\ud83c\udf9b\ufe0f",
    color: "oklch(var(--nova-cyan))",
    glow: "oklch(0.74 0.1 204 / 0.15)",
    title: "Three Pro Views",
    desc: "Arrange, Session, and Mix \u2014 the complete DAW workflow in one browser tab.",
  },
  {
    icon: "\ud83e\udde0",
    color: "oklch(var(--nova-violet))",
    glow: "oklch(0.67 0.16 288 / 0.15)",
    title: "AI-Powered Creation",
    desc: "Chord suggestions, melody generation, and auto-mix \u2014 coming in the next sprint.",
  },
];

function WaveformCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const BAR_COUNT = 28;
    const phases = Array.from(
      { length: BAR_COUNT },
      () => Math.random() * Math.PI * 2,
    );
    const speeds = Array.from(
      { length: BAR_COUNT },
      () => 0.4 + Math.random() * 1.2,
    );
    const baseHeights = Array.from(
      { length: BAR_COUNT },
      () => 0.15 + Math.random() * 0.45,
    );
    const colors = [
      "oklch(0.52 0.22 283)",
      "oklch(0.74 0.1 204)",
      "oklch(0.67 0.16 288)",
    ];

    let dpr = window.devicePixelRatio || 1;

    function resize() {
      dpr = window.devicePixelRatio || 1;
      canvas!.width = canvas!.offsetWidth * dpr;
      canvas!.height = canvas!.offsetHeight * dpr;
      ctx!.scale(dpr, dpr);
    }
    resize();
    window.addEventListener("resize", resize);

    let t = 0;
    function draw() {
      const W = canvas!.offsetWidth;
      const H = canvas!.offsetHeight;
      ctx!.clearRect(0, 0, W, H);

      const grad = ctx!.createRadialGradient(
        W / 2,
        H / 2,
        0,
        W / 2,
        H / 2,
        W * 0.6,
      );
      grad.addColorStop(0, "oklch(0.52 0.22 283 / 0.07)");
      grad.addColorStop(1, "transparent");
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, W, H);

      const barW = Math.floor((W * 0.72) / BAR_COUNT);
      const gap = Math.floor(barW * 0.35);
      const usedW = BAR_COUNT * (barW + gap) - gap;
      const startX = (W - usedW) / 2;

      for (let i = 0; i < BAR_COUNT; i++) {
        const phase = phases[i] + t * speeds[i];
        const height =
          baseHeights[i] * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(phase)));
        const barH = Math.max(4, height * H * 0.72);
        const x = startX + i * (barW + gap);
        const y = (H - barH) / 2;
        const color = colors[i % 3];

        const barGrad = ctx!.createLinearGradient(x, y, x, y + barH);
        barGrad.addColorStop(0, color.replace(")", " / 0.9)"));
        barGrad.addColorStop(0.5, color.replace(")", " / 0.65)"));
        barGrad.addColorStop(1, color.replace(")", " / 0.9)"));

        ctx!.fillStyle = barGrad;
        ctx!.beginPath();
        const r = Math.min(barW / 2, 3);
        ctx!.roundRect(x, y, barW, barH, r);
        ctx!.fill();

        ctx!.save();
        ctx!.globalAlpha = 0.25;
        ctx!.filter = "blur(6px)";
        ctx!.fillStyle = color;
        ctx!.beginPath();
        ctx!.roundRect(x - 2, y - 2, barW + 4, barH + 4, r + 2);
        ctx!.fill();
        ctx!.restore();
      }

      ctx!.strokeStyle = "oklch(0.52 0.22 283 / 0.18)";
      ctx!.lineWidth = 1;
      ctx!.beginPath();
      ctx!.moveTo(startX - 12, H / 2);
      ctx!.lineTo(startX + usedW + 12, H / 2);
      ctx!.stroke();

      t += 0.016;
      rafRef.current = requestAnimationFrame(draw);
    }

    draw();
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full"
      style={{ display: "block" }}
    />
  );
}

export function LandingPage({ onLaunch }: LandingPageProps) {
  return (
    <div
      data-ocid="landing.page"
      style={{
        height: "100dvh",
        overflowY: "scroll",
        scrollSnapType: "y mandatory",
        scrollBehavior: "smooth",
      }}
    >
      {/* HERO */}
      <section
        data-ocid="landing.hero.section"
        style={{
          height: "100dvh",
          scrollSnapAlign: "start",
          position: "relative",
          background: "oklch(var(--nova-bg))",
          overflow: "hidden",
          display: "flex",
          alignItems: "stretch",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 70% 60% at 65% 50%, oklch(0.52 0.22 283 / 0.14) 0%, transparent 70%), " +
              "radial-gradient(ellipse 40% 40% at 20% 80%, oklch(0.67 0.16 288 / 0.08) 0%, transparent 60%)",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(circle, oklch(0.52 0.22 283 / 0.12) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
            pointerEvents: "none",
          }}
        />

        <div
          style={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            display: "flex",
            alignItems: "center",
            padding: "0 clamp(1.5rem, 6vw, 6rem)",
            gap: "clamp(2rem, 5vw, 4rem)",
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              flex: "1 1 340px",
              maxWidth: 560,
              display: "flex",
              flexDirection: "column",
              gap: "1.5rem",
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}
            >
              <span
                style={{
                  fontFamily: "'Syne', sans-serif",
                  fontWeight: 800,
                  fontSize: "clamp(2rem, 4vw, 2.75rem)",
                  letterSpacing: "-0.02em",
                  color: "oklch(var(--nova-accent))",
                  lineHeight: 1,
                }}
              >
                NOVA
              </span>
              <span
                style={{
                  fontFamily: "'DM Mono', monospace",
                  fontWeight: 400,
                  fontSize: "0.65rem",
                  letterSpacing: "0.18em",
                  color: "oklch(var(--nova-text-muted))",
                  textTransform: "uppercase",
                  paddingTop: "0.4rem",
                  borderLeft: "1px solid oklch(var(--nova-border))",
                  paddingLeft: "0.6rem",
                }}
              >
                DAW
              </span>
            </div>

            <h1
              style={{
                fontFamily: "'Syne', sans-serif",
                fontWeight: 800,
                fontSize: "clamp(2.2rem, 5.5vw, 4rem)",
                lineHeight: 1.08,
                letterSpacing: "-0.035em",
                color: "oklch(var(--nova-text))",
                margin: 0,
              }}
            >
              Make Music in the Browser.{" "}
              <span
                style={{
                  background:
                    "linear-gradient(135deg, oklch(var(--nova-accent)), oklch(var(--nova-cyan)))",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                No Install. No Limits.
              </span>
            </h1>

            <p
              style={{
                fontFamily: "'DM Sans', sans-serif",
                fontWeight: 400,
                fontSize: "clamp(1rem, 2vw, 1.2rem)",
                lineHeight: 1.65,
                color: "oklch(var(--nova-text-sec))",
                margin: 0,
                maxWidth: 460,
              }}
            >
              A professional DAW with Arrange, Session, and Mix views — built
              for the modern producer.
            </p>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "1rem",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                data-ocid="landing.hero.primary_button"
                onClick={onLaunch}
                style={{
                  fontFamily: "'Syne', sans-serif",
                  fontWeight: 700,
                  fontSize: "1rem",
                  letterSpacing: "0.03em",
                  padding: "0.85rem 2.2rem",
                  borderRadius: "0.5rem",
                  border: "none",
                  cursor: "pointer",
                  background:
                    "linear-gradient(135deg, oklch(0.52 0.22 283), oklch(0.62 0.2 270))",
                  color: "oklch(0.97 0.005 255)",
                  boxShadow:
                    "0 0 0 1px oklch(0.52 0.22 283 / 0.4), 0 8px 32px oklch(0.52 0.22 283 / 0.35)",
                  transition: "transform 0.15s ease, box-shadow 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow =
                    "0 0 0 1px oklch(0.52 0.22 283 / 0.6), 0 12px 40px oklch(0.52 0.22 283 / 0.5)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "";
                  e.currentTarget.style.boxShadow =
                    "0 0 0 1px oklch(0.52 0.22 283 / 0.4), 0 8px 32px oklch(0.52 0.22 283 / 0.35)";
                }}
              >
                Launch NOVA →
              </button>
              <span
                style={{
                  fontFamily: "'DM Mono', monospace",
                  fontSize: "0.72rem",
                  color: "oklch(var(--nova-text-muted))",
                  letterSpacing: "0.08em",
                }}
              >
                Free to start
              </span>
            </div>
          </div>

          <div
            style={{
              flex: "1 1 300px",
              minHeight: 260,
              maxWidth: 560,
              height: "clamp(240px, 36vh, 380px)",
              borderRadius: "1rem",
              overflow: "hidden",
              border: "1px solid oklch(var(--nova-border))",
              background: "oklch(var(--nova-surface))",
              boxShadow:
                "inset 0 1px 0 oklch(1 0 0 / 0.04), 0 24px 64px oklch(0 0 0 / 0.5)",
              position: "relative",
            }}
          >
            <div
              style={{
                padding: "0.5rem 0.85rem",
                borderBottom: "1px solid oklch(var(--nova-border))",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                background: "oklch(var(--nova-surface2))",
              }}
            >
              {WINDOW_DOTS.map((d) => (
                <div
                  key={d.key}
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: "50%",
                    background: d.color,
                  }}
                />
              ))}
              <span
                style={{
                  fontFamily: "'DM Mono', monospace",
                  fontSize: "0.65rem",
                  color: "oklch(var(--nova-text-muted))",
                  letterSpacing: "0.1em",
                  marginLeft: "auto",
                }}
              >
                NOVA — ARRANGE VIEW
              </span>
            </div>

            <div
              style={{
                padding: "0.6rem 0.85rem 0",
                display: "flex",
                flexDirection: "column",
                gap: "5px",
              }}
            >
              {MINI_TRACKS.map((track) => (
                <div
                  key={track.label}
                  style={{ display: "flex", alignItems: "center", height: 18 }}
                >
                  <span
                    style={{
                      fontFamily: "'DM Mono', monospace",
                      fontSize: "0.55rem",
                      color: "oklch(var(--nova-text-muted))",
                      width: 46,
                      flexShrink: 0,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {track.label}
                  </span>
                  <div
                    style={{
                      flex: 1,
                      height: "100%",
                      background: "oklch(var(--nova-bg))",
                      borderRadius: 3,
                      position: "relative",
                      overflow: "hidden",
                    }}
                  >
                    {track.clips.map((pos, clipIdx) => (
                      <div
                        key={`${track.label}-clip-${clipIdx}`}
                        style={{
                          position: "absolute",
                          left: `${pos * 100}%`,
                          width: "18%",
                          top: 2,
                          bottom: 2,
                          background: track.color,
                          borderRadius: 2,
                          opacity: 0.75,
                        }}
                      />
                    ))}
                    <div
                      style={{
                        position: "absolute",
                        top: -2,
                        bottom: -2,
                        width: 1,
                        background: "oklch(0.92 0.012 255 / 0.8)",
                        left: "38%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                flex: 1,
                padding: "0.5rem 0.85rem 0.85rem",
                height: "calc(100% - 120px)",
              }}
            >
              <WaveformCanvas />
            </div>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: "2rem",
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "0.4rem",
          }}
        >
          <span
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: "0.62rem",
              letterSpacing: "0.15em",
              color: "oklch(var(--nova-text-muted))",
              textTransform: "uppercase",
            }}
          >
            Scroll
          </span>
          <div
            style={{
              width: 1,
              height: 28,
              background:
                "linear-gradient(to bottom, oklch(var(--nova-text-muted)), transparent)",
              animation: "scrollPulse 1.6s ease-in-out infinite",
            }}
          />
        </div>
      </section>

      {/* FEATURES */}
      <section
        data-ocid="landing.features.section"
        style={{
          height: "100dvh",
          scrollSnapAlign: "start",
          position: "relative",
          background: "oklch(var(--nova-surface))",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "repeating-linear-gradient(oklch(var(--nova-grid-major) / 0.5) 0px, transparent 1px, transparent 48px, oklch(var(--nova-grid-major) / 0.5) 49px), " +
              "repeating-linear-gradient(90deg, oklch(var(--nova-grid-major) / 0.5) 0px, transparent 1px, transparent 48px, oklch(var(--nova-grid-major) / 0.5) 49px)",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 120,
            background:
              "linear-gradient(to bottom, oklch(var(--nova-bg)), transparent)",
            pointerEvents: "none",
          }}
        />

        <div
          style={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            maxWidth: 1100,
            padding: "0 clamp(1.5rem, 6vw, 4rem)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "clamp(2rem, 5vh, 3.5rem)",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <span
              style={{
                fontFamily: "'DM Mono', monospace",
                fontSize: "0.68rem",
                letterSpacing: "0.2em",
                color: "oklch(var(--nova-accent))",
                textTransform: "uppercase",
              }}
            >
              Why NOVA
            </span>
            <h2
              style={{
                fontFamily: "'Syne', sans-serif",
                fontWeight: 700,
                fontSize: "clamp(1.75rem, 4vw, 2.75rem)",
                letterSpacing: "-0.025em",
                color: "oklch(var(--nova-text))",
                margin: "0.6rem 0 0",
              }}
            >
              Everything You Need. Nothing You Don't.
            </h2>
          </div>

          <div
            style={{
              display: "flex",
              gap: "clamp(1rem, 3vw, 1.75rem)",
              width: "100%",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            {FEATURES.map((f) => (
              <div
                key={f.title}
                style={{
                  flex: "1 1 260px",
                  maxWidth: 320,
                  background: "oklch(var(--nova-surface2))",
                  border: "1px solid oklch(var(--nova-border))",
                  borderRadius: "0.875rem",
                  padding: "clamp(1.5rem, 3vw, 2.25rem)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                  boxShadow: "inset 0 1px 0 oklch(1 0 0 / 0.04)",
                  transition: "border-color 0.2s, box-shadow 0.2s",
                  cursor: "default",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor =
                    "oklch(0.52 0.22 283 / 0.5)";
                  e.currentTarget.style.boxShadow = `0 8px 32px ${f.glow}, inset 0 1px 0 oklch(1 0 0 / 0.04)`;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "";
                  e.currentTarget.style.boxShadow =
                    "inset 0 1px 0 oklch(1 0 0 / 0.04)";
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "0.625rem",
                    background: f.glow,
                    border: `1px solid ${f.color.replace(")", " / 0.3)")}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.5rem",
                  }}
                >
                  {f.icon}
                </div>
                <div>
                  <h3
                    style={{
                      fontFamily: "'Syne', sans-serif",
                      fontWeight: 700,
                      fontSize: "1.075rem",
                      letterSpacing: "-0.01em",
                      color: "oklch(var(--nova-text))",
                      margin: "0 0 0.45rem",
                    }}
                  >
                    {f.title}
                  </h3>
                  <p
                    style={{
                      fontFamily: "'DM Sans', sans-serif",
                      fontSize: "0.9rem",
                      lineHeight: 1.6,
                      color: "oklch(var(--nova-text-sec))",
                      margin: 0,
                    }}
                  >
                    {f.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section
        data-ocid="landing.cta.section"
        style={{
          height: "100dvh",
          scrollSnapAlign: "start",
          position: "relative",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(155deg, oklch(var(--nova-bg)) 0%, oklch(var(--nova-surface3)) 60%, oklch(0.13 0.03 300) 100%)",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 55% 55% at 80% 20%, oklch(0.63 0.19 22 / 0.12) 0%, transparent 65%), " +
              "radial-gradient(ellipse 50% 50% at 20% 80%, oklch(0.67 0.16 288 / 0.14) 0%, transparent 65%)",
            pointerEvents: "none",
          }}
        />

        <div
          style={{
            position: "relative",
            zIndex: 1,
            textAlign: "center",
            maxWidth: 720,
            padding: "0 clamp(1.5rem, 6vw, 4rem)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "clamp(1.25rem, 3vh, 2rem)",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              background: "oklch(0.52 0.22 283 / 0.12)",
              border: "1px solid oklch(0.52 0.22 283 / 0.3)",
              borderRadius: "100px",
              padding: "0.3rem 0.9rem",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "oklch(0.52 0.22 283)",
                display: "block",
              }}
            />
            <span
              style={{
                fontFamily: "'DM Mono', monospace",
                fontSize: "0.65rem",
                letterSpacing: "0.15em",
                color: "oklch(var(--nova-accent))",
                textTransform: "uppercase",
              }}
            >
              Now in Beta
            </span>
          </div>

          <h2
            style={{
              fontFamily: "'Syne', sans-serif",
              fontWeight: 800,
              fontSize: "clamp(2.25rem, 6vw, 4.5rem)",
              lineHeight: 1.06,
              letterSpacing: "-0.04em",
              color: "oklch(var(--nova-text))",
              margin: 0,
            }}
          >
            Your Studio.
            <br />
            <span
              style={{
                background:
                  "linear-gradient(135deg, oklch(var(--nova-coral)), oklch(var(--nova-violet)))",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Your Browser.
            </span>
            <br />
            Your Sound.
          </h2>

          <p
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontWeight: 400,
              fontSize: "clamp(1rem, 2vw, 1.175rem)",
              lineHeight: 1.7,
              color: "oklch(var(--nova-text-sec))",
              margin: 0,
              maxWidth: 520,
            }}
          >
            NOVA brings professional music production to everyone — no
            downloads, no dongles, no compromises.
          </p>

          <button
            type="button"
            data-ocid="landing.cta.primary_button"
            onClick={onLaunch}
            style={{
              fontFamily: "'Syne', sans-serif",
              fontWeight: 700,
              fontSize: "1.05rem",
              letterSpacing: "0.03em",
              padding: "0.95rem 2.6rem",
              borderRadius: "0.5rem",
              border: "none",
              cursor: "pointer",
              background:
                "linear-gradient(135deg, oklch(0.52 0.22 283), oklch(0.62 0.2 270))",
              color: "oklch(0.97 0.005 255)",
              boxShadow:
                "0 0 0 1px oklch(0.52 0.22 283 / 0.4), 0 10px 40px oklch(0.52 0.22 283 / 0.4)",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px) scale(1.02)";
              e.currentTarget.style.boxShadow =
                "0 0 0 1px oklch(0.52 0.22 283 / 0.7), 0 16px 48px oklch(0.52 0.22 283 / 0.55)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "";
              e.currentTarget.style.boxShadow =
                "0 0 0 1px oklch(0.52 0.22 283 / 0.4), 0 10px 40px oklch(0.52 0.22 283 / 0.4)";
            }}
          >
            Launch NOVA →
          </button>

          <p
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: "0.72rem",
              letterSpacing: "0.06em",
              color: "oklch(var(--nova-text-muted))",
              margin: 0,
            }}
          >
            Free to start. Pro features unlocked with NOVA subscription.
          </p>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: "1.5rem",
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <p
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.75rem",
              color: "oklch(var(--nova-text-muted))",
              margin: 0,
            }}
          >
            © {new Date().getFullYear()}.{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "oklch(var(--nova-text-muted))",
                textDecoration: "none",
              }}
            >
              Built with ♥ using caffeine.ai
            </a>
          </p>
        </div>
      </section>

      <style>{`
        @keyframes scrollPulse {
          0%, 100% { transform: translateY(0); opacity: 1; }
          50% { transform: translateY(6px); opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}
