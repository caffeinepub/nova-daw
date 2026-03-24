import type { Clip, Track } from "@/backend";
import { useTransport } from "@/contexts/TransportContext";
import { useCallback, useRef } from "react";
import { TRACK_HEIGHT, resolveTrackColor } from "./TrackSidebar";

const BAR_WIDTH = 80;
const RULER_HEIGHT = 28;
const RULER_LABEL_BARS = new Set([1, 5, 9, 13, 17, 21, 25, 29]);

function generateWaveformPath(
  seed: number,
  width: number,
  height: number,
): string {
  let r = (seed * 1664525 + 1013904223) >>> 0;
  const lcg = () => {
    r = (r * 1664525 + 1013904223) >>> 0;
    return r / 0xffffffff;
  };
  const mid = height / 2;
  const steps = Math.max(8, Math.floor(width / 6));
  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width;
    const y = mid + (lcg() * 2 - 1) * mid * 0.65;
    parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return parts.join(" ");
}

function renderMidiDots(seed: number, width: number, height: number) {
  let r = ((seed * 22695477 + 1) ^ (seed >>> 16)) >>> 0;
  const lcg = () => {
    r = (r * 1664525 + 1013904223) >>> 0;
    return r / 0xffffffff;
  };
  const count = Math.floor(width / 12);
  return Array.from({ length: count }, (_, idx) => ({
    x: lcg() * (width - 8),
    y: 4 + lcg() * (height - 12),
    w: 4 + lcg() * 12,
    idx,
  }));
}

interface ClipBlockProps {
  clip: Clip;
  color: string;
  trackIndex: number;
}

function ClipBlock({ clip, color, trackIndex }: ClipBlockProps) {
  const startBar = Number(clip.startBar);
  const lengthBars = Number(clip.lengthBars);
  const x = startBar * BAR_WIDTH;
  const w = lengthBars * BAR_WIDTH - 2;
  const h = TRACK_HEIGHT - 2;
  const hex = resolveTrackColor(color);
  const seed = Number(clip.id) * 9973 + trackIndex * 1234;
  const isMidi = clip.clipType === "midi";
  const clipId = clip.id.toString();

  const wPath = isMidi ? null : generateWaveformPath(seed, w, h - 20);
  const midiDots = isMidi ? renderMidiDots(seed, w, h - 20) : null;

  return (
    <g transform={`translate(${x}, 1)`}>
      <rect
        width={w}
        height={h}
        rx={6}
        ry={6}
        fill={hex}
        fillOpacity={0.18}
        stroke={hex}
        strokeOpacity={0.5}
        strokeWidth={1}
      />
      <text
        x={8}
        y={14}
        fill={hex}
        fontSize={10}
        fontFamily="'DM Sans', sans-serif"
        fontWeight={600}
        opacity={0.9}
      >
        {clip.clipLabel || (isMidi ? "MIDI" : "Audio")}
      </text>
      <g transform="translate(0, 18)" clipPath={`url(#clip-${clipId})`}>
        <clipPath id={`clip-${clipId}`}>
          <rect x={0} y={0} width={w} height={h - 20} />
        </clipPath>
        {wPath && (
          <path
            d={wPath}
            fill="none"
            stroke={hex}
            strokeWidth={1.2}
            strokeOpacity={0.55}
            strokeLinejoin="round"
          />
        )}
        {midiDots?.map((dot) => (
          <rect
            key={`dot-${clipId}-${dot.idx}`}
            x={dot.x}
            y={dot.y}
            width={dot.w}
            height={3}
            rx={1}
            fill={hex}
            fillOpacity={0.7}
          />
        ))}
      </g>
    </g>
  );
}

// Pre-computed ruler data — bar number (1-indexed) is the stable key
function buildRulerBars(totalBars: number) {
  return Array.from({ length: totalBars + 1 }, (_, i) => ({
    barNum: i + 1,
    xPos: i * BAR_WIDTH,
    isMajor: i % 4 === 0,
    showLabel: RULER_LABEL_BARS.has(i + 1) || i === 0,
  }));
}

interface ArrangementCanvasProps {
  tracks: Track[];
  clipsByTrackId: Map<string, Clip[]>;
}

export function ArrangementCanvas({
  tracks,
  clipsByTrackId,
}: ArrangementCanvasProps) {
  const { currentBar, totalBars, seekToBar } = useTransport();
  const scrollRef = useRef<HTMLDivElement>(null);

  const totalWidth = totalBars * BAR_WIDTH;
  const totalHeight = RULER_HEIGHT + tracks.length * TRACK_HEIGHT;
  const playheadX = (currentBar / totalBars) * totalWidth;
  const rulerBars = buildRulerBars(totalBars);

  // Build grid bar numbers per track — same for each track, but keyed by barNum
  const gridBars = Array.from({ length: totalBars + 1 }, (_, i) => ({
    barNum: i + 1,
    xPos: i * BAR_WIDTH,
    isMajor: i % 4 === 0,
  }));

  const handleSeek = useCallback(
    (clientX: number, rect: DOMRect) => {
      const x = clientX - rect.left;
      const bar = (x / totalWidth) * totalBars;
      seekToBar(Math.max(0, bar));
    },
    [totalWidth, totalBars, seekToBar],
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      handleSeek(e.clientX, e.currentTarget.getBoundingClientRect());
    },
    [handleSeek],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<SVGSVGElement>) => {
      if (e.key === "ArrowLeft") seekToBar(Math.max(0, currentBar - 1));
      if (e.key === "ArrowRight")
        seekToBar(Math.min(totalBars - 0.001, currentBar + 1));
    },
    [seekToBar, currentBar, totalBars],
  );

  return (
    <div
      className="flex-1 overflow-auto relative"
      ref={scrollRef}
      style={{ background: "oklch(var(--nova-bg))" }}
    >
      <svg
        data-ocid="arrange.canvas_target"
        width={totalWidth}
        height={totalHeight}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        role="application"
        aria-label="Arrangement canvas"
        className="cursor-crosshair select-none"
        style={{ display: "block", outline: "none" }}
      >
        {/* --- RULER --- */}
        <g>
          <rect
            x={0}
            y={0}
            width={totalWidth}
            height={RULER_HEIGHT}
            fill="#0F1117"
          />
          <line
            x1={0}
            y1={RULER_HEIGHT}
            x2={totalWidth}
            y2={RULER_HEIGHT}
            stroke="#22283A"
            strokeWidth={1}
          />
          {rulerBars.map((bar) => (
            <g key={`ruler-${bar.barNum}`}>
              <line
                x1={bar.xPos}
                y1={bar.isMajor ? RULER_HEIGHT - 12 : RULER_HEIGHT - 6}
                x2={bar.xPos}
                y2={RULER_HEIGHT}
                stroke={bar.isMajor ? "#A9B0C2" : "#4A5170"}
                strokeWidth={bar.isMajor ? 1 : 0.5}
              />
              {bar.showLabel && (
                <text
                  x={bar.xPos + 4}
                  y={RULER_HEIGHT - 14}
                  fill="#6E778F"
                  fontSize={10}
                  fontFamily="'DM Mono', monospace"
                  fontWeight={400}
                >
                  {bar.barNum}
                </text>
              )}
            </g>
          ))}
        </g>

        {/* --- TRACK LANES --- */}
        {tracks.map((track, trackIndex) => {
          const yOffset = RULER_HEIGHT + trackIndex * TRACK_HEIGHT;
          const trackKey = track.id.toString();
          const clips = clipsByTrackId.get(trackKey) ?? [];
          return (
            <g key={trackKey} transform={`translate(0, ${yOffset})`}>
              <rect
                x={0}
                y={0}
                width={totalWidth}
                height={TRACK_HEIGHT}
                fill={trackIndex % 2 === 0 ? "#0A0C12" : "#080A0F"}
              />
              {gridBars.map((bar) => (
                <line
                  key={`grid-${trackKey}-${bar.barNum}`}
                  x1={bar.xPos}
                  y1={0}
                  x2={bar.xPos}
                  y2={TRACK_HEIGHT}
                  stroke={bar.isMajor ? "#242C40" : "#1A2030"}
                  strokeWidth={0.5}
                />
              ))}
              <line
                x1={0}
                y1={TRACK_HEIGHT - 1}
                x2={totalWidth}
                y2={TRACK_HEIGHT - 1}
                stroke="#22283A"
                strokeWidth={0.5}
              />
              {clips.map((clip) => (
                <ClipBlock
                  key={clip.id.toString()}
                  clip={clip}
                  color={track.color}
                  trackIndex={trackIndex}
                />
              ))}
            </g>
          );
        })}

        {/* --- PLAYHEAD --- */}
        <g style={{ pointerEvents: "none" }}>
          <line
            x1={playheadX}
            y1={0}
            x2={playheadX}
            y2={totalHeight}
            stroke="white"
            strokeWidth={1.5}
            strokeOpacity={0.9}
          />
          <polygon
            points={`${playheadX - 6},0 ${playheadX + 6},0 ${playheadX},10`}
            fill="white"
            fillOpacity={0.9}
          />
        </g>
      </svg>
    </div>
  );
}
