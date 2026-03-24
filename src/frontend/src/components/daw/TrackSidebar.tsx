import type { Track } from "@/backend";
import { useAudioEngine } from "@/contexts/AudioEngineContext";
import { useTransport } from "@/contexts/TransportContext";
import { Plus, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const TRACK_HEIGHT = 80;

function resolveTrackColor(color: string): string {
  const map: Record<string, string> = {
    cyan: "#26C6DA",
    coral: "#FF6B5A",
    violet: "#A78BFA",
    teal: "#20D3A7",
    purple: "#7C6BFF",
    amber: "#FFB547",
    blue: "#60A5FA",
  };
  if (color.startsWith("#")) return color;
  return map[color.toLowerCase()] ?? "#7C6BFF";
}

const CHANNELS = ["left", "right"] as const;
const SEGMENTS = [0, 1, 2, 3, 4, 5, 6] as const;

function LevelMeter({
  color,
  isPlaying,
  isMuted,
  volume,
}: { color: string; isPlaying: boolean; isMuted: boolean; volume: number }) {
  const [leftLevel, setLeftLevel] = useState(0.3);
  const [rightLevel, setRightLevel] = useState(0.2);
  const rafRef = useRef<number | null>(null);
  const timeRef = useRef(0);

  const active = isPlaying && !isMuted;

  useEffect(() => {
    if (!active) {
      setLeftLevel(0);
      setRightLevel(0);
      return;
    }
    const baseVol = volume / 100;
    const tick = (ts: number) => {
      if (ts - timeRef.current > 60) {
        timeRef.current = ts;
        setLeftLevel(baseVol * (0.3 + Math.random() * 0.65));
        setRightLevel(baseVol * (0.3 + Math.random() * 0.65));
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [active, volume]);

  const hex = resolveTrackColor(color);
  const channelLevels = { left: leftLevel, right: rightLevel };

  return (
    <div className="flex gap-0.5 items-end" style={{ height: 28, width: 14 }}>
      {CHANNELS.map((ch) => (
        <div
          key={ch}
          className="flex flex-col-reverse gap-px"
          style={{ width: 5, height: "100%" }}
        >
          {SEGMENTS.map((seg) => {
            const threshold = seg / 7;
            const lit = channelLevels[ch] > threshold;
            let segColor = hex;
            if (seg >= 5) segColor = "#EF4444";
            else if (seg >= 4) segColor = "#FBBF24";
            return (
              <div
                key={seg}
                style={{
                  flex: 1,
                  borderRadius: 1,
                  background: lit ? segColor : "oklch(0.18 0.02 255)",
                  transition: "background 0.06s",
                }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

interface TrackStripProps {
  track: Track;
  index: number;
  isSelected: boolean;
  onSelect(): void;
}

function TrackStrip({ track, index, isSelected, onSelect }: TrackStripProps) {
  const { isPlaying } = useTransport();
  const { trackStates, setTrackMuted, setTrackSoloed, setTrackVolume } =
    useAudioEngine();

  // Track index maps directly to AudioEngine instrument index
  const audioIdx = index;
  const state = trackStates[audioIdx];
  const muted = state?.muted ?? false;
  const soloed = state?.soloed ?? false;
  const volume = state?.volume ?? 80;

  const hex = resolveTrackColor(track.color);
  const stripNum = index + 1;

  // Determine if this track is actually audible
  const anySoloed = trackStates.some((s) => s?.soloed);
  const audible = !muted && (!anySoloed || soloed);

  return (
    <button
      type="button"
      data-ocid={`track.item.${stripNum}`}
      onClick={onSelect}
      className="flex items-center gap-2 px-3 w-full text-left cursor-pointer transition-colors relative shrink-0"
      style={{
        height: TRACK_HEIGHT,
        background: isSelected
          ? "oklch(var(--nova-surface3))"
          : "oklch(var(--nova-surface))",
        borderBottom: "1px solid oklch(var(--nova-border))",
      }}
    >
      {/* Color accent bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{ background: hex }}
      />

      {/* Track number */}
      <span
        className="font-mono select-none ml-2"
        style={{
          color: "oklch(var(--nova-text-muted))",
          minWidth: 16,
          fontSize: 10,
        }}
      >
        {String(stripNum).padStart(2, "0")}
      </span>

      {/* Name + controls */}
      <div className="flex-1 flex flex-col gap-1.5 min-w-0">
        <span
          className="font-semibold truncate"
          style={{ color: hex, fontSize: 13 }}
        >
          {track.name}
        </span>

        {/* Mute / Solo */}
        <div className="flex gap-1">
          <button
            type="button"
            data-ocid={`track.toggle.${stripNum}`}
            onClick={(e) => {
              e.stopPropagation();
              setTrackMuted(audioIdx, !muted);
            }}
            className="px-1.5 py-0.5 rounded font-bold tracking-widest transition-all"
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: 9,
              background: muted
                ? "oklch(var(--nova-amber) / 0.15)"
                : "oklch(var(--nova-surface3))",
              color: muted
                ? "oklch(var(--nova-amber))"
                : "oklch(var(--nova-text-muted))",
              border: `1px solid ${muted ? "oklch(var(--nova-amber) / 0.4)" : "oklch(var(--nova-border))"}`,
            }}
            aria-pressed={muted}
          >
            M
          </button>
          <button
            type="button"
            data-ocid={`track.toggle.${stripNum}`}
            onClick={(e) => {
              e.stopPropagation();
              setTrackSoloed(audioIdx, !soloed);
            }}
            className="px-1.5 py-0.5 rounded font-bold tracking-widest transition-all"
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: 9,
              background: soloed
                ? "oklch(var(--nova-accent) / 0.15)"
                : "oklch(var(--nova-surface3))",
              color: soloed
                ? "oklch(var(--nova-accent))"
                : "oklch(var(--nova-text-muted))",
              border: `1px solid ${soloed ? "oklch(var(--nova-accent) / 0.4)" : "oklch(var(--nova-border))"}`,
            }}
            aria-pressed={soloed}
          >
            S
          </button>
        </div>

        {/* Volume slider */}
        <div className="flex items-center gap-1.5">
          <Volume2
            size={9}
            style={{ color: "oklch(var(--nova-text-muted))", flexShrink: 0 }}
          />
          <input
            data-ocid={`track.input.${stripNum}`}
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => setTrackVolume(audioIdx, Number(e.target.value))}
            onClick={(e) => e.stopPropagation()}
            className="flex-1 h-1 cursor-pointer"
            style={{ accentColor: hex }}
            aria-label={`${track.name} volume`}
          />
          <span
            className="font-mono tabular-nums"
            style={{
              color: "oklch(var(--nova-text-muted))",
              minWidth: 24,
              fontSize: 9,
            }}
          >
            {volume}
          </span>
        </div>
      </div>

      <LevelMeter
        color={track.color}
        isPlaying={isPlaying}
        isMuted={!audible}
        volume={volume}
      />
    </button>
  );
}

interface TrackSidebarProps {
  tracks: Track[];
  projectName: string;
  selectedTrackId: bigint | null;
  onSelectTrack(id: bigint): void;
}

export function TrackSidebar({
  tracks,
  projectName,
  selectedTrackId,
  onSelectTrack,
}: TrackSidebarProps) {
  return (
    <aside
      className="shrink-0 flex flex-col border-r"
      style={{
        width: 270,
        background: "oklch(var(--nova-surface))",
        borderColor: "oklch(var(--nova-border))",
      }}
    >
      <div
        className="flex items-center justify-between px-3 shrink-0 border-b"
        style={{
          height: 32,
          borderColor: "oklch(var(--nova-border))",
          background: "oklch(var(--nova-surface2))",
        }}
      >
        <span
          className="font-semibold truncate"
          style={{
            color: "oklch(var(--nova-text-sec))",
            fontSize: 11,
            letterSpacing: "0.06em",
          }}
        >
          {projectName || "PROJECT"}
        </span>
        <button
          type="button"
          data-ocid="track.open_modal_button"
          className="flex items-center justify-center w-5 h-5 rounded transition-colors hover:bg-white/10"
          style={{ color: "oklch(var(--nova-text-muted))" }}
          aria-label="Add track"
        >
          <Plus size={12} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tracks.map((track, i) => (
          <TrackStrip
            key={track.id.toString()}
            track={track}
            index={i}
            isSelected={selectedTrackId === track.id}
            onSelect={() => onSelectTrack(track.id)}
          />
        ))}
      </div>
    </aside>
  );
}

export { TRACK_HEIGHT, resolveTrackColor };
