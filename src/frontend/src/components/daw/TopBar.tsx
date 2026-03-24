import { useAudioEngine } from "@/contexts/AudioEngineContext";
import { useTransport } from "@/contexts/TransportContext";
import { cn } from "@/lib/utils";
import {
  ChevronDown,
  Circle,
  Cpu,
  Pause,
  Play,
  Repeat,
  SkipBack,
  Square,
  ZoomIn,
} from "lucide-react";

function formatPosition(bar: number): string {
  const barNum = Math.floor(bar) + 1;
  const beatFraction = (bar - Math.floor(bar)) * 4;
  const beatNum = Math.floor(beatFraction) + 1;
  const tickFraction = (beatFraction - Math.floor(beatFraction)) * 240;
  const tickNum = Math.floor(tickFraction);
  return `${String(barNum).padStart(3, "0")}.${String(beatNum).padStart(2, "0")}.${String(tickNum).padStart(3, "0")}`;
}

interface TopBarProps {
  projectName: string;
}

export function TopBar({ projectName }: TopBarProps) {
  const {
    isPlaying,
    isRecording,
    isLooping,
    currentBar,
    bpm,
    togglePlay,
    stop,
    toggleRecord,
    toggleLoop,
    setBpm,
    goToStart,
  } = useTransport();
  const { isAudioReady, resumeAudio } = useAudioEngine();

  return (
    <header
      className="flex items-center justify-between shrink-0 px-3 border-b"
      style={{
        height: 48,
        background: "oklch(var(--nova-surface2))",
        borderColor: "oklch(var(--nova-border))",
      }}
    >
      {/* Left */}
      <div className="flex items-center gap-3 min-w-[200px]">
        <span
          className="font-display font-bold select-none"
          style={{
            color: "oklch(var(--nova-accent))",
            fontSize: 15,
            letterSpacing: "0.15em",
          }}
        >
          NOVA
        </span>
        <div
          className="h-4 w-px"
          style={{ background: "oklch(var(--nova-border))" }}
        />
        <span
          className="text-sm font-medium truncate max-w-[140px]"
          style={{ color: "oklch(var(--nova-text-sec))" }}
        >
          {projectName}
        </span>
      </div>

      {/* Center transport */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          data-ocid="transport.button"
          onClick={goToStart}
          className="flex items-center justify-center w-8 h-8 rounded transition-colors hover:bg-white/5"
          title="Back to start (Home)"
        >
          <SkipBack
            size={14}
            style={{ color: "oklch(var(--nova-text-sec))" }}
          />
        </button>

        <button
          type="button"
          data-ocid="transport.button"
          onClick={stop}
          className="flex items-center justify-center w-8 h-8 rounded transition-colors hover:bg-white/5"
          title="Stop"
        >
          <Square
            size={13}
            fill="currentColor"
            style={{ color: "oklch(var(--nova-text-sec))" }}
          />
        </button>

        <button
          type="button"
          data-ocid="transport.primary_button"
          onClick={togglePlay}
          className={cn(
            "flex items-center justify-center w-9 h-9 rounded-full transition-all",
            isPlaying ? "shadow-lg" : "hover:scale-105",
          )}
          style={{
            background: isPlaying
              ? "oklch(var(--nova-accent))"
              : "oklch(var(--nova-accent) / 0.15)",
            border: `1px solid oklch(var(--nova-accent) / ${isPlaying ? "1" : "0.4"})`,
          }}
          title="Play / Pause (Space)"
        >
          {isPlaying ? (
            <Pause size={15} fill="white" color="white" />
          ) : (
            <Play
              size={15}
              fill="white"
              color="white"
              style={{ marginLeft: 2 }}
            />
          )}
        </button>

        <button
          type="button"
          data-ocid="transport.toggle"
          onClick={toggleRecord}
          className="flex items-center justify-center w-8 h-8 rounded transition-all hover:bg-white/5"
          title="Record (R)"
          style={{
            color: isRecording
              ? "oklch(var(--nova-coral))"
              : "oklch(var(--nova-text-muted))",
          }}
        >
          <Circle
            size={13}
            fill={isRecording ? "currentColor" : "none"}
            strokeWidth={2}
          />
        </button>

        <button
          type="button"
          data-ocid="transport.toggle"
          onClick={toggleLoop}
          className="flex items-center justify-center w-8 h-8 rounded transition-colors"
          title="Loop (L)"
          style={{
            background: isLooping
              ? "oklch(var(--nova-accent) / 0.15)"
              : "transparent",
            color: isLooping
              ? "oklch(var(--nova-accent))"
              : "oklch(var(--nova-text-muted))",
          }}
        >
          <Repeat size={13} />
        </button>

        {/* Position readout */}
        <div
          className="font-mono tabular-nums select-none px-3 py-1 rounded mx-2"
          style={{
            background: "oklch(var(--nova-bg))",
            color: "oklch(var(--nova-text))",
            border: "1px solid oklch(var(--nova-border))",
            fontFamily: "'DM Mono', monospace",
            fontSize: 13,
            letterSpacing: "0.04em",
            minWidth: 112,
          }}
        >
          {formatPosition(currentBar)}
        </div>

        {/* BPM */}
        <div
          className="flex items-center gap-1"
          style={{
            background: "oklch(var(--nova-bg))",
            border: "1px solid oklch(var(--nova-border))",
            borderRadius: 6,
            padding: "2px 4px",
          }}
        >
          <button
            type="button"
            data-ocid="transport.button"
            onClick={() => setBpm(bpm - 1)}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-white/5 transition-colors"
            style={{ color: "oklch(var(--nova-text-muted))", fontSize: 13 }}
          >
            −
          </button>
          <span
            className="font-mono tabular-nums select-none"
            style={{
              color: "oklch(var(--nova-text))",
              minWidth: 70,
              textAlign: "center",
              fontFamily: "'DM Mono', monospace",
              fontSize: 12,
            }}
          >
            {bpm.toFixed(2)} BPM
          </span>
          <button
            type="button"
            data-ocid="transport.button"
            onClick={() => setBpm(bpm + 1)}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-white/5 transition-colors"
            style={{ color: "oklch(var(--nova-text-muted))", fontSize: 13 }}
          >
            +
          </button>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2 min-w-[200px] justify-end">
        {/* Audio status indicator */}
        <button
          type="button"
          data-ocid="audio.toggle"
          onClick={resumeAudio}
          title={
            isAudioReady ? "Audio engine running" : "Click to enable audio"
          }
          className="flex items-center gap-1 px-2 py-1 rounded transition-all"
          style={{
            border: `1px solid ${isAudioReady ? "oklch(var(--nova-accent) / 0.45)" : "oklch(var(--nova-border))"}`,
            background: isAudioReady
              ? "oklch(var(--nova-accent) / 0.10)"
              : "transparent",
            fontFamily: "'DM Mono', monospace",
            fontSize: 10,
            letterSpacing: "0.1em",
            color: isAudioReady
              ? "oklch(var(--nova-accent))"
              : "oklch(var(--nova-text-muted))",
            cursor: isAudioReady ? "default" : "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ fontSize: 8 }}>{isAudioReady ? "●" : "○"}</span>
          <span>{isAudioReady ? "AUDIO" : "CLICK TO ENABLE"}</span>
        </button>

        <div
          className="flex items-center gap-1 px-2 py-1 rounded"
          style={{
            border: "1px solid oklch(var(--nova-border))",
            fontSize: 11,
            color: "oklch(var(--nova-text-sec))",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          <span>1/16</span>
          <ChevronDown size={10} />
        </div>
        <div
          className="flex items-center gap-1 px-2 py-1 rounded"
          style={{
            fontSize: 10,
            color: "oklch(var(--nova-text-muted))",
            fontFamily: "'DM Mono', monospace",
          }}
        >
          <Cpu size={10} />
          <span>12%</span>
        </div>
        <div
          className="flex items-center gap-1 px-2 py-1 rounded"
          style={{ fontSize: 10, color: "oklch(var(--nova-text-muted))" }}
        >
          <ZoomIn size={10} />
          <span>100%</span>
        </div>
      </div>
    </header>
  );
}
