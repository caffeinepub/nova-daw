import { Cloud, Layers, Music, Share2, Sliders, Zap } from "lucide-react";
import type { DAWView } from "./ViewTabs";

const VIEW_META: Record<
  Exclude<DAWView, "arrange">,
  { icon: React.ReactNode; title: string; description: string; color: string }
> = {
  session: {
    icon: <Layers size={32} />,
    title: "Session View",
    description:
      "Non-linear clip launcher for live performance. Rows are tracks, columns are scenes. Trigger clips, chain follow actions, and control your set in real time.",
    color: "oklch(var(--nova-teal))",
  },
  mix: {
    icon: <Sliders size={32} />,
    title: "Mix Console",
    description:
      "Full-screen analog-style mixing console. Per-channel EQ, compression, 8 compressor models, sends, and vintage bus saturation — all at a glance.",
    color: "oklch(var(--nova-violet))",
  },
  score: {
    icon: <Music size={32} />,
    title: "Score Editor",
    description:
      "Full sheet music notation editor. Edit MIDI as standard notation, export MusicXML and PDF, and synchronize to video for film composition.",
    color: "oklch(var(--nova-amber))",
  },
  performance: {
    icon: <Zap size={32} />,
    title: "Performance View",
    description:
      "Minimal, gig-optimized full-screen UI. Set list, clip grid, macro controls, and live FX — stripped to everything you need and nothing you don't.",
    color: "oklch(var(--nova-coral))",
  },
  cloud: {
    icon: <Cloud size={32} />,
    title: "Cloud Hub",
    description:
      "Manage all your projects, collaborators, and version history. See who's editing live, leave timestamped comments, and restore any previous version.",
    color: "oklch(var(--nova-cyan))",
  },
  export: {
    icon: <Share2 size={32} />,
    title: "Export & Distribution",
    description:
      "Bounce stems, export Dolby Atmos, distribute directly to Spotify, Apple Music, and DistroKid — all from within NOVA, without leaving your session.",
    color: "oklch(var(--nova-accent))",
  },
};

export function ComingSoon({ view }: { view: Exclude<DAWView, "arrange"> }) {
  const meta = VIEW_META[view];

  return (
    <div
      data-ocid="coming_soon.panel"
      className="flex-1 flex flex-col items-center justify-center gap-6"
      style={{ background: "oklch(var(--nova-bg))" }}
    >
      <div
        className="flex flex-col items-center gap-4 text-center max-w-sm"
        style={{ color: meta.color }}
      >
        <div
          className="flex items-center justify-center w-20 h-20 rounded-2xl"
          style={{
            background: `${meta.color.replace(")", " / 0.1)")}`,
            border: `1px solid ${meta.color.replace(")", " / 0.2)")}`,
          }}
        >
          {meta.icon}
        </div>
        <div>
          <h2
            className="font-display font-bold mb-2"
            style={{
              fontSize: 22,
              color: "oklch(var(--nova-text))",
              letterSpacing: "-0.02em",
            }}
          >
            {meta.title}
          </h2>
          <p
            className="text-sm leading-relaxed"
            style={{
              color: "oklch(var(--nova-text-muted))",
              fontSize: 13,
              lineHeight: 1.7,
            }}
          >
            {meta.description}
          </p>
        </div>
        <div
          className="px-4 py-1.5 rounded-full text-xs font-mono tracking-widest uppercase"
          style={{
            background: `${meta.color.replace(")", " / 0.1)")}`,
            border: `1px solid ${meta.color.replace(")", " / 0.3)")}`,
            color: meta.color,
            fontFamily: "'DM Mono', monospace",
            fontSize: 10,
            letterSpacing: "0.15em",
          }}
        >
          Coming in Phase 2
        </div>
      </div>
    </div>
  );
}
