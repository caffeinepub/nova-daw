import { EQ_BAND_TYPES, NUM_TRACKS, audioEngine } from "@/audio/AudioEngine";
import type { EQBand } from "@/contexts/AudioEngineContext";
import { useAudioEngine } from "@/contexts/AudioEngineContext";
import { useCallback, useEffect, useRef, useState } from "react";

// ─── Constants ────────────────────────────────────────────────────────────

const TRACK_NAMES = ["Kick", "Snare", "Hi-Hat", "Bass", "Synth", "Chords"];
const TRACK_COLORS = [
  "oklch(0.65 0.22 25)",
  "oklch(0.65 0.18 160)",
  "oklch(0.65 0.20 280)",
  "oklch(0.65 0.22 220)",
  "oklch(0.68 0.20 140)",
  "oklch(0.65 0.22 60)",
];

const EQ_BAND_COLORS = [
  "oklch(0.68 0.20 140)", // green - low shelf
  "oklch(0.65 0.22 220)", // blue - low mid
  "oklch(0.65 0.22 60)", // amber - high mid
  "oklch(0.65 0.22 25)", // red - high shelf
];

const EQ_BAND_LABELS = ["LOW", "LO-MID", "HI-MID", "HIGH"];

// ─── EQ curve math ────────────────────────────────────────────────────────

function computeMagnitudeResponse(
  bands: EQBand[],
  sampleRate: number,
  freqs: number[],
): number[] {
  return freqs.map((f) => {
    let totalDB = 0;
    for (let b = 0; b < bands.length; b++) {
      const { freq: fc, gain: gainDB, q: Q } = bands[b];
      const type = EQ_BAND_TYPES[b];
      if (gainDB === 0) continue;

      const w0 = (2 * Math.PI * fc) / sampleRate;
      const omega = (2 * Math.PI * f) / sampleRate;
      const cosW = Math.cos(w0);
      const sinW = Math.sin(w0);
      const A = 10 ** (gainDB / 40);
      const sqA = Math.sqrt(A);

      let b0: number;
      let b1: number;
      let b2: number;
      let a0: number;
      let a1: number;
      let a2: number;

      if (type === "peaking") {
        const alpha = sinW / (2 * Q);
        b0 = 1 + alpha * A;
        b1 = -2 * cosW;
        b2 = 1 - alpha * A;
        a0 = 1 + alpha / A;
        a1 = -2 * cosW;
        a2 = 1 - alpha / A;
      } else if (type === "lowshelf") {
        const alphaVal = (sinW * Math.sqrt(2)) / 2;
        b0 = A * (A + 1 - (A - 1) * cosW + 2 * sqA * alphaVal);
        b1 = 2 * A * (A - 1 - (A + 1) * cosW);
        b2 = A * (A + 1 - (A - 1) * cosW - 2 * sqA * alphaVal);
        a0 = A + 1 + (A - 1) * cosW + 2 * sqA * alphaVal;
        a1 = -2 * (A - 1 + (A + 1) * cosW);
        a2 = A + 1 + (A - 1) * cosW - 2 * sqA * alphaVal;
      } else {
        // highshelf
        const alphaVal = (sinW * Math.sqrt(2)) / 2;
        b0 = A * (A + 1 + (A - 1) * cosW + 2 * sqA * alphaVal);
        b1 = -2 * A * (A - 1 + (A + 1) * cosW);
        b2 = A * (A + 1 + (A - 1) * cosW - 2 * sqA * alphaVal);
        a0 = A + 1 - (A - 1) * cosW + 2 * sqA * alphaVal;
        a1 = 2 * (A - 1 - (A + 1) * cosW);
        a2 = A + 1 - (A - 1) * cosW - 2 * sqA * alphaVal;
      }

      // Normalize by a0
      b0 /= a0;
      b1 /= a0;
      b2 /= a0;
      a1 /= a0;
      a2 /= a0;

      // Evaluate |H(e^jw)|^2
      const cosOm = Math.cos(omega);
      const sinOm = Math.sin(omega);
      const cos2Om = Math.cos(2 * omega);
      const sin2Om = Math.sin(2 * omega);

      const numRe = b0 + b1 * cosOm + b2 * cos2Om;
      const numIm = -b1 * sinOm - b2 * sin2Om;
      const denRe = 1 + a1 * cosOm + a2 * cos2Om;
      const denIm = -a1 * sinOm - a2 * sin2Om;

      const magSq =
        (numRe * numRe + numIm * numIm) / (denRe * denRe + denIm * denIm);
      totalDB += 10 * Math.log10(Math.max(1e-12, magSq));
    }
    return totalDB;
  });
}

// ─── Rotary Knob ─────────────────────────────────────────────────────────

interface KnobProps {
  value: number; // 0-100
  min?: number;
  max?: number;
  size?: number;
  color?: string;
  label?: string;
  onChange: (v: number) => void;
  "data-ocid"?: string;
}

function Knob({
  value,
  min = 0,
  max = 100,
  size = 32,
  color,
  label,
  onChange,
  "data-ocid": ocid,
}: KnobProps) {
  const dragStart = useRef<{ y: number; val: number } | null>(null);

  const pct = (value - min) / (max - min);
  const angleDeg = -135 + pct * 270;
  const rad = (angleDeg * Math.PI) / 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;
  const dotR = 2.5;
  const dotX = cx + r * 0.72 * Math.sin(rad);
  const dotY = cy - r * 0.72 * Math.cos(rad);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      dragStart.current = { y: e.clientY, val: value };
      (e.target as Element).setPointerCapture(e.pointerId);
    },
    [value],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragStart.current) return;
      const delta = dragStart.current.y - e.clientY;
      const range = max - min;
      const newVal = Math.max(
        min,
        Math.min(max, dragStart.current.val + (delta / 80) * range),
      );
      onChange(Math.round(newVal * 10) / 10);
    },
    [min, max, onChange],
  );

  const handlePointerUp = useCallback(() => {
    dragStart.current = null;
  }, []);

  // Arc path
  const startAngle = -135;
  const endAngle = -135 + pct * 270;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const arcR = r - 1;
  const ax1 = cx + arcR * Math.sin(toRad(startAngle));
  const ay1 = cy - arcR * Math.cos(toRad(startAngle));
  const ax2 = cx + arcR * Math.sin(toRad(endAngle));
  const ay2 = cy - arcR * Math.cos(toRad(endAngle));
  const largeArc = pct * 270 > 180 ? 1 : 0;

  return (
    <div
      className="flex flex-col items-center gap-0.5 select-none"
      data-ocid={ocid}
    >
      <svg
        role="img"
        aria-label={label ?? "Knob"}
        width={size}
        height={size}
        style={{ cursor: "ns-resize", touchAction: "none" }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {/* Track circle */}
        <circle
          cx={cx}
          cy={cy}
          r={r - 1}
          fill="none"
          stroke="oklch(0.22 0.03 255)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${((270 / 360) * 2 * Math.PI * (r - 1)).toFixed(1)} 999`}
          strokeDashoffset={`${((45 / 360) * 2 * Math.PI * (r - 1) * -1).toFixed(1)}`}
          transform={`rotate(-135 ${cx} ${cy})`}
        />
        {/* Active arc */}
        {pct > 0.001 && (
          <path
            d={`M ${ax1} ${ay1} A ${arcR} ${arcR} 0 ${largeArc} 1 ${ax2} ${ay2}`}
            fill="none"
            stroke={color ?? "oklch(0.52 0.22 283)"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
        {/* Knob body */}
        <circle cx={cx} cy={cy} r={r - 5} fill="oklch(0.18 0.02 255)" />
        <circle cx={cx} cy={cy} r={r - 5} fill="oklch(0.22 0.025 255 / 0.5)" />
        {/* Pointer dot */}
        <circle
          cx={dotX}
          cy={dotY}
          r={dotR}
          fill={color ?? "oklch(0.52 0.22 283)"}
        />
      </svg>
      {label && (
        <span
          style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: 8,
            color: "oklch(0.54 0.025 255)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

// ─── VU Meter ─────────────────────────────────────────────────────────────

interface VUMeterProps {
  trackIdx: number;
  height?: number;
}

function VUMeter({ trackIdx, height = 80 }: VUMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelRef = useRef(0);
  const peakRef = useRef(0);
  const peakHoldRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return;

    const SEGS = 14;
    const segH = Math.floor((height - 2) / SEGS) - 1;
    const segW = canvas.width - 4;

    const animate = () => {
      const target = audioEngine.getTrackLevel(trackIdx);
      levelRef.current = levelRef.current * 0.75 + target * 0.25;
      if (target > peakRef.current) {
        peakRef.current = target;
        peakHoldRef.current = 60;
      } else {
        peakHoldRef.current--;
        if (peakHoldRef.current < 0) {
          peakRef.current = Math.max(0, peakRef.current - 0.01);
        }
      }

      ctx2d.clearRect(0, 0, canvas.width, canvas.height);

      const fillSegs = Math.round(levelRef.current * SEGS);
      const peakSeg = Math.min(SEGS - 1, Math.round(peakRef.current * SEGS));

      for (let s = 0; s < SEGS; s++) {
        const y = height - 2 - s * (segH + 1) - segH;
        const isActive = s < fillSegs;
        const isPeak = s === peakSeg && peakHoldRef.current > 0;

        let color: string;
        if (s >= SEGS - 2)
          color =
            isActive || isPeak ? "oklch(0.65 0.22 25)" : "oklch(0.20 0.03 25)";
        else if (s >= SEGS - 5)
          color =
            isActive || isPeak ? "oklch(0.82 0.15 87)" : "oklch(0.20 0.03 87)";
        else
          color =
            isActive || isPeak
              ? "oklch(0.68 0.20 140)"
              : "oklch(0.16 0.02 140)";

        ctx2d.fillStyle = color;
        ctx2d.fillRect(2, y, segW, segH);
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [trackIdx, height]);

  return (
    <canvas
      ref={canvasRef}
      width={16}
      height={height}
      style={{ imageRendering: "pixelated" }}
    />
  );
}

// ─── Master VU Meter ──────────────────────────────────────────────────────

function MasterVU({ height = 100 }: { height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelRef = useRef(0);
  const peakRef = useRef(0);
  const peakHoldRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return;

    const SEGS = 18;
    const segH = Math.floor((height - 2) / SEGS) - 1;
    const colW = 8;

    const drawCol = (
      x: number,
      fillSegs: number,
      peakSeg: number,
      peakActive: boolean,
    ) => {
      for (let s = 0; s < SEGS; s++) {
        const y = height - 2 - s * (segH + 1) - segH;
        const isActive = s < fillSegs;
        const isPeak = s === peakSeg && peakActive;
        let color: string;
        if (s >= SEGS - 2)
          color =
            isActive || isPeak ? "oklch(0.65 0.22 25)" : "oklch(0.18 0.03 25)";
        else if (s >= SEGS - 5)
          color =
            isActive || isPeak ? "oklch(0.82 0.15 87)" : "oklch(0.18 0.03 87)";
        else
          color =
            isActive || isPeak
              ? "oklch(0.68 0.20 140)"
              : "oklch(0.15 0.02 140)";
        ctx2d.fillStyle = color;
        ctx2d.fillRect(x, y, colW, segH);
      }
    };

    const animate = () => {
      const target = audioEngine.getMasterLevel();
      levelRef.current = levelRef.current * 0.75 + target * 0.25;
      if (target > peakRef.current) {
        peakRef.current = target;
        peakHoldRef.current = 60;
      } else {
        peakHoldRef.current--;
        if (peakHoldRef.current < 0)
          peakRef.current = Math.max(0, peakRef.current - 0.01);
      }

      ctx2d.clearRect(0, 0, canvas.width, canvas.height);
      const fillSegs = Math.round(levelRef.current * SEGS);
      const peakSeg = Math.min(SEGS - 1, Math.round(peakRef.current * SEGS));
      const peakActive = peakHoldRef.current > 0;

      drawCol(0, fillSegs, peakSeg, peakActive);
      drawCol(10, Math.max(0, fillSegs - 1), peakSeg, peakActive);

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [height]);

  return (
    <canvas
      ref={canvasRef}
      width={20}
      height={height}
      style={{ imageRendering: "pixelated" }}
    />
  );
}

// ─── Vertical Fader ───────────────────────────────────────────────────────

interface FaderProps {
  value: number; // 0-100
  height?: number;
  color?: string;
  onChange: (v: number) => void;
  "data-ocid"?: string;
}

function VerticalFader({
  value,
  height = 160,
  color,
  onChange,
  "data-ocid": ocid,
}: FaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);

  const pct = value / 100;
  const thumbH = 20;
  const travelH = height - thumbH;
  const thumbTop = (1 - pct) * travelH;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragRef.current = { startY: e.clientY, startVal: value };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const delta = dragRef.current.startY - e.clientY;
    const newVal = Math.max(
      0,
      Math.min(100, dragRef.current.startVal + (delta / travelH) * 100),
    );
    onChange(Math.round(newVal));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      ref={trackRef}
      data-ocid={ocid}
      style={{
        position: "relative",
        width: 18,
        height,
        background: "oklch(0.12 0.015 255)",
        borderRadius: 9,
        cursor: "ns-resize",
        touchAction: "none",
        userSelect: "none",
      }}
    >
      {/* Fill */}
      <div
        style={{
          position: "absolute",
          bottom: thumbH / 2,
          left: 6,
          width: 6,
          height: `${pct * travelH}px`,
          background: color ?? "oklch(0.52 0.22 283)",
          borderRadius: 3,
          opacity: 0.5,
        }}
      />
      {/* 0dB notch */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: travelH * 0.25 + thumbH / 2 - 1,
          height: 1,
          background: "oklch(0.35 0.025 255)",
        }}
      />
      {/* Thumb */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: thumbTop,
          height: thumbH,
          background:
            "linear-gradient(180deg, oklch(0.35 0.03 255) 0%, oklch(0.28 0.025 255) 100%)",
          borderRadius: 4,
          border: "1px solid oklch(0.40 0.035 255)",
          boxShadow: "0 1px 4px oklch(0 0 0 / 0.4)",
          cursor: "ns-resize",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {/* Grip lines */}
        {[0, 4, 8].map((o) => (
          <div
            key={`grip-${o}`}
            style={{
              position: "absolute",
              left: 3,
              right: 3,
              top: 5 + o,
              height: 1,
              background: "oklch(0.50 0.025 255)",
              borderRadius: 1,
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── EQ Display ───────────────────────────────────────────────────────────

interface EQDisplayProps {
  bands: EQBand[];
  trackIdx: number;
  trackColor: string;
  onBandChange: (bandIdx: number, params: Partial<EQBand>) => void;
}

const EQ_WIDTH = 94;
const EQ_HEIGHT = 100;
const EQ_DB_RANGE = 12;
const EQ_FREQ_MIN = 20;
const EQ_FREQ_MAX = 20000;
const SAMPLE_RATE = 48000;
const NUM_CURVE_POINTS = 120;

function freqToX(f: number): number {
  return (
    (Math.log10(f / EQ_FREQ_MIN) / Math.log10(EQ_FREQ_MAX / EQ_FREQ_MIN)) *
    EQ_WIDTH
  );
}

function dbToY(db: number): number {
  return EQ_HEIGHT / 2 - (db / EQ_DB_RANGE) * (EQ_HEIGHT / 2);
}

function EQDisplay({
  bands,
  trackIdx,
  trackColor,
  onBandChange,
}: EQDisplayProps) {
  const [selectedBand, setSelectedBand] = useState<number | null>(null);
  const dragRef = useRef<{
    bandIdx: number;
    startX: number;
    startY: number;
    startFreq: number;
    startGain: number;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Generate curve points
  const freqs = Array.from(
    { length: NUM_CURVE_POINTS },
    (_, i) =>
      EQ_FREQ_MIN * (EQ_FREQ_MAX / EQ_FREQ_MIN) ** (i / (NUM_CURVE_POINTS - 1)),
  );
  const dbValues = computeMagnitudeResponse(bands, SAMPLE_RATE, freqs);

  // SVG path for curve
  const pathD = dbValues
    .map((db, i) => {
      const x = freqToX(freqs[i]);
      const y = dbToY(Math.max(-EQ_DB_RANGE, Math.min(EQ_DB_RANGE, db)));
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  // Fill path
  const fillD = `${pathD} L ${EQ_WIDTH} ${EQ_HEIGHT / 2} L 0 ${EQ_HEIGHT / 2} Z`;

  const handleDotPointerDown = (e: React.PointerEvent, bandIdx: number) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedBand(bandIdx);
    dragRef.current = {
      bandIdx,
      startX: e.clientX,
      startY: e.clientY,
      startFreq: bands[bandIdx].freq,
      startGain: bands[bandIdx].gain,
    };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = EQ_WIDTH / rect.width;
    const scaleY = EQ_HEIGHT / rect.height;

    const dx = (e.clientX - dragRef.current.startX) * scaleX;
    const dy = (e.clientY - dragRef.current.startY) * scaleY;

    const bandIdx = dragRef.current.bandIdx;
    const newFreq = Math.max(
      EQ_FREQ_MIN,
      Math.min(
        EQ_FREQ_MAX,
        dragRef.current.startFreq * 10 ** ((dx / EQ_WIDTH) * 3),
      ),
    );
    const newGain = Math.max(
      -EQ_DB_RANGE,
      Math.min(
        EQ_DB_RANGE,
        dragRef.current.startGain - (dy / (EQ_HEIGHT / 2)) * EQ_DB_RANGE,
      ),
    );

    onBandChange(bandIdx, {
      freq: Math.round(newFreq),
      gain: Math.round(newGain * 10) / 10,
    });
  };

  const handleSvgPointerUp = () => {
    dragRef.current = null;
  };

  const selBand = selectedBand !== null ? bands[selectedBand] : null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        alignItems: "center",
      }}
    >
      <svg
        role="img"
        aria-label={`EQ for track ${trackIdx + 1}`}
        ref={svgRef}
        width={EQ_WIDTH}
        height={EQ_HEIGHT}
        viewBox={`0 0 ${EQ_WIDTH} ${EQ_HEIGHT}`}
        style={{
          background: "oklch(0.08 0.012 255)",
          borderRadius: 3,
          border: "1px solid oklch(0.20 0.025 255)",
          cursor: "crosshair",
          touchAction: "none",
        }}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
      >
        {/* Grid lines */}
        {[-9, -6, -3, 3, 6, 9].map((db) => (
          <line
            key={db}
            x1={0}
            x2={EQ_WIDTH}
            y1={dbToY(db)}
            y2={dbToY(db)}
            stroke="oklch(0.20 0.02 255)"
            strokeWidth={0.5}
          />
        ))}
        <line
          x1={0}
          x2={EQ_WIDTH}
          y1={EQ_HEIGHT / 2}
          y2={EQ_HEIGHT / 2}
          stroke="oklch(0.28 0.03 255)"
          strokeWidth={1}
        />
        {/* Freq grid */}
        {[100, 1000, 10000].map((f) => (
          <line
            key={f}
            x1={freqToX(f)}
            x2={freqToX(f)}
            y1={0}
            y2={EQ_HEIGHT}
            stroke="oklch(0.18 0.02 255)"
            strokeWidth={0.5}
          />
        ))}

        {/* Curve fill */}
        <path d={fillD} fill={trackColor.replace(")", " / 0.12)")} />
        {/* Curve line */}
        <path
          d={pathD}
          fill="none"
          stroke={trackColor}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Band dots */}
        {bands.map((band, bi) => (
          <circle
            key={EQ_BAND_LABELS[bi]}
            cx={freqToX(band.freq)}
            cy={dbToY(Math.max(-EQ_DB_RANGE, Math.min(EQ_DB_RANGE, band.gain)))}
            r={selectedBand === bi ? 5 : 4}
            fill={EQ_BAND_COLORS[bi]}
            stroke={selectedBand === bi ? "white" : "oklch(0.12 0.015 255)"}
            strokeWidth={1.5}
            style={{ cursor: "grab", touchAction: "none" }}
            onPointerDown={(e) => handleDotPointerDown(e, bi)}
          />
        ))}
      </svg>

      {/* Readout */}
      <div
        style={{ height: 16, display: "flex", gap: 6, alignItems: "center" }}
      >
        {selBand ? (
          <>
            <span
              style={{
                fontFamily: "'DM Mono', monospace",
                fontSize: 8,
                color: EQ_BAND_COLORS[selectedBand!],
              }}
            >
              {selBand.freq >= 1000
                ? `${(selBand.freq / 1000).toFixed(1)}k`
                : `${selBand.freq}`}
              Hz
            </span>
            <span
              style={{
                fontFamily: "'DM Mono', monospace",
                fontSize: 8,
                color: "oklch(0.72 0.018 255)",
              }}
            >
              {selBand.gain >= 0 ? "+" : ""}
              {selBand.gain.toFixed(1)}dB
            </span>
          </>
        ) : (
          <span
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: 8,
              color: "oklch(0.40 0.02 255)",
            }}
          >
            drag to edit
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Channel Strip ────────────────────────────────────────────────────────

interface ChannelStripProps {
  trackIdx: number;
  name: string;
  color: string;
  state: { muted: boolean; soloed: boolean; volume: number };
  eqBands: EQBand[];
  reverbSend: number;
  delaySend: number;
  onMute: () => void;
  onSolo: () => void;
  onVolume: (v: number) => void;
  onEQBand: (bandIdx: number, params: Partial<EQBand>) => void;
  onReverbSend: (v: number) => void;
  onDelaySend: (v: number) => void;
}

function ChannelStrip({
  trackIdx,
  name,
  color,
  state,
  eqBands,
  reverbSend,
  delaySend,
  onMute,
  onSolo,
  onVolume,
  onEQBand,
  onReverbSend,
  onDelaySend,
}: ChannelStripProps) {
  const sectionLabel = (text: string) => (
    <div
      style={{
        fontFamily: "'DM Mono', monospace",
        fontSize: 8,
        color: "oklch(0.40 0.02 255)",
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        marginBottom: 3,
        marginTop: 4,
      }}
    >
      {text}
    </div>
  );

  const btnStyle = (
    active: boolean,
    activeColor: string,
  ): React.CSSProperties => ({
    fontFamily: "'DM Mono', monospace",
    fontSize: 9,
    fontWeight: 600,
    letterSpacing: "0.06em",
    padding: "2px 6px",
    borderRadius: 3,
    border: `1px solid ${active ? activeColor : "oklch(0.25 0.025 255)"}`,
    background: active
      ? `${activeColor.replace(")", " / 0.20)")}`
      : "oklch(0.12 0.015 255)",
    color: active ? activeColor : "oklch(0.50 0.025 255)",
    cursor: "pointer",
    transition: "all 0.1s",
    userSelect: "none",
  });

  const inserts = ["Insert 1", "Insert 2"];

  return (
    <div
      data-ocid={`mix.channel.${trackIdx + 1}.panel`}
      style={{
        width: 110,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "oklch(0.10 0.012 255)",
        border: "1px solid oklch(0.17 0.020 255)",
        borderRadius: 4,
        overflow: "hidden",
        paddingBottom: 8,
      }}
    >
      {/* Color bar */}
      <div
        style={{ width: "100%", height: 4, background: color, flexShrink: 0 }}
      />

      {/* Name */}
      <div
        style={{
          fontFamily: "'Syne', sans-serif",
          fontSize: 11,
          fontWeight: 600,
          color: "oklch(0.88 0.012 255)",
          letterSpacing: "0.06em",
          padding: "5px 0 4px",
          textAlign: "center",
        }}
      >
        {name}
      </div>

      {/* Fader + VU row */}
      {sectionLabel("fader")}
      <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
        <VUMeter trackIdx={trackIdx} height={140} />
        <VerticalFader
          value={state.volume}
          height={140}
          color={color}
          onChange={onVolume}
          data-ocid={`mix.channel.${trackIdx + 1}.input`}
        />
      </div>

      {/* Volume readout */}
      <div
        style={{
          fontFamily: "'DM Mono', monospace",
          fontSize: 9,
          color: "oklch(0.54 0.025 255)",
          marginTop: 3,
        }}
      >
        {state.volume === 0
          ? "-∞"
          : `${(20 * Math.log10(state.volume / 100)).toFixed(1)}`}{" "}
        dB
      </div>

      {/* Pan */}
      {sectionLabel("pan")}
      <Knob
        value={50}
        min={0}
        max={100}
        size={28}
        color={color}
        label="PAN"
        onChange={() => {}}
        data-ocid={`mix.channel.${trackIdx + 1}.select`}
      />

      {/* M/S/A */}
      {sectionLabel("ctrl")}
      <div style={{ display: "flex", gap: 3 }}>
        <button
          type="button"
          style={btnStyle(state.muted, "oklch(0.82 0.15 87)")}
          onClick={onMute}
          data-ocid={`mix.channel.${trackIdx + 1}.toggle`}
        >
          M
        </button>
        <button
          type="button"
          style={btnStyle(state.soloed, "oklch(0.68 0.20 140)")}
          onClick={onSolo}
          data-ocid={`mix.channel.${trackIdx + 1}.secondary_button`}
        >
          S
        </button>
        <button
          type="button"
          style={btnStyle(false, "oklch(0.65 0.22 25)")}
          data-ocid={`mix.channel.${trackIdx + 1}.button`}
        >
          A
        </button>
      </div>

      {/* Sends */}
      {sectionLabel("sends")}
      <div style={{ display: "flex", gap: 10 }}>
        <Knob
          value={reverbSend * 100}
          min={0}
          max={100}
          size={28}
          color="oklch(0.65 0.20 280)"
          label="REV"
          onChange={(v) => onReverbSend(v / 100)}
        />
        <Knob
          value={delaySend * 100}
          min={0}
          max={100}
          size={28}
          color="oklch(0.65 0.22 220)"
          label="DLY"
          onChange={(v) => onDelaySend(v / 100)}
        />
      </div>

      {/* EQ */}
      {sectionLabel("eq")}
      <EQDisplay
        bands={eqBands}
        trackIdx={trackIdx}
        trackColor={color}
        onBandChange={onEQBand}
      />

      {/* Insert slots */}
      {sectionLabel("inserts")}
      {inserts.map((ins) => (
        <div
          key={ins}
          style={{
            width: 92,
            height: 18,
            marginBottom: 3,
            borderRadius: 3,
            border: "1px dashed oklch(0.22 0.025 255)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "'DM Mono', monospace",
            fontSize: 8,
            color: "oklch(0.35 0.02 255)",
            letterSpacing: "0.08em",
            cursor: "pointer",
          }}
        >
          + {ins.toUpperCase()}
        </div>
      ))}
    </div>
  );
}

// ─── Master Strip ─────────────────────────────────────────────────────────

interface MasterStripProps {
  volume: number;
  onVolume: (v: number) => void;
}

const MASTER_INSERTS = ["Master EQ", "Limiter", "Meter"];

function MasterStrip({ volume, onVolume }: MasterStripProps) {
  const [limiter, setLimiter] = useState(true);

  const sectionLabel = (text: string) => (
    <div
      style={{
        fontFamily: "'DM Mono', monospace",
        fontSize: 8,
        color: "oklch(0.40 0.02 255)",
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        marginBottom: 3,
        marginTop: 4,
      }}
    >
      {text}
    </div>
  );

  return (
    <div
      data-ocid="mix.master.panel"
      style={{
        width: 120,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "oklch(0.11 0.015 255)",
        border: "1px solid oklch(0.22 0.030 255)",
        borderRadius: 4,
        overflow: "hidden",
        paddingBottom: 8,
      }}
    >
      {/* Color bar */}
      <div
        style={{
          width: "100%",
          height: 4,
          background:
            "linear-gradient(90deg, oklch(0.52 0.22 283), oklch(0.65 0.18 160))",
          flexShrink: 0,
        }}
      />

      {/* Label */}
      <div
        style={{
          fontFamily: "'Syne', sans-serif",
          fontSize: 11,
          fontWeight: 700,
          color: "oklch(0.92 0.012 255)",
          letterSpacing: "0.12em",
          padding: "5px 0 4px",
          textAlign: "center",
        }}
      >
        MASTER
      </div>

      {/* VU Meters + Fader */}
      {sectionLabel("output")}
      <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
        <MasterVU height={140} />
        <VerticalFader
          value={volume * 100}
          height={140}
          color="oklch(0.52 0.22 283)"
          onChange={(v) => onVolume(v / 100)}
          data-ocid="mix.master.input"
        />
      </div>

      {/* Output readout */}
      <div
        style={{
          fontFamily: "'DM Mono', monospace",
          fontSize: 9,
          color: "oklch(0.54 0.025 255)",
          marginTop: 3,
        }}
      >
        {volume === 0 ? "-∞" : `${(20 * Math.log10(volume)).toFixed(1)}`} dB
      </div>

      {/* Limiter */}
      {sectionLabel("limit")}
      <button
        type="button"
        data-ocid="mix.master.toggle"
        onClick={() => {
          setLimiter((v) => !v);
          audioEngine.setLimiter(!limiter);
        }}
        style={{
          fontFamily: "'DM Mono', monospace",
          fontSize: 9,
          fontWeight: 600,
          letterSpacing: "0.08em",
          padding: "3px 12px",
          borderRadius: 3,
          border: `1px solid ${limiter ? "oklch(0.68 0.20 140)" : "oklch(0.25 0.025 255)"}`,
          background: limiter
            ? "oklch(0.68 0.20 140 / 0.15)"
            : "oklch(0.12 0.015 255)",
          color: limiter ? "oklch(0.68 0.20 140)" : "oklch(0.45 0.025 255)",
          cursor: "pointer",
          transition: "all 0.1s",
        }}
      >
        LIMITER
      </button>

      {/* Level display */}
      {sectionLabel("level")}
      <div
        style={{
          fontFamily: "'DM Mono', monospace",
          fontSize: 10,
          color: "oklch(0.72 0.018 255)",
          background: "oklch(0.08 0.012 255)",
          borderRadius: 3,
          padding: "3px 8px",
          border: "1px solid oklch(0.18 0.02 255)",
          letterSpacing: "0.08em",
        }}
      >
        {(volume * 100).toFixed(0)}%
      </div>

      {/* Inserts area */}
      <div style={{ marginTop: 6 }}>
        {sectionLabel("inserts")}
        {MASTER_INSERTS.map((ins) => (
          <div
            key={ins}
            style={{
              width: 100,
              height: 18,
              marginBottom: 3,
              borderRadius: 3,
              background:
                ins === "Limiter" ? "oklch(0.14 0.018 255)" : "transparent",
              border: `1px solid ${ins === "Limiter" ? "oklch(0.30 0.030 255)" : "oklch(0.22 0.025 255)"}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "'DM Mono', monospace",
              fontSize: 8,
              color:
                ins === "Limiter"
                  ? "oklch(0.68 0.20 140)"
                  : "oklch(0.35 0.02 255)",
              letterSpacing: "0.08em",
              cursor: "pointer",
            }}
          >
            {ins.toUpperCase()}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── MixView ──────────────────────────────────────────────────────────────

export function MixView() {
  const {
    trackStates,
    setTrackMuted,
    setTrackSoloed,
    setTrackVolume,
    trackEQ,
    setEQBand,
    reverbSends,
    delaySends,
    setReverbSend,
    setDelaySend,
    masterVolume,
    setMasterVolume,
  } = useAudioEngine();

  return (
    <div
      data-ocid="mix.section"
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        background: "oklch(0.07 0.010 255)",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          height: 36,
          flexShrink: 0,
          borderBottom: "1px solid oklch(0.17 0.020 255)",
          display: "flex",
          alignItems: "center",
          gap: 12,
          paddingLeft: 16,
          paddingRight: 16,
        }}
      >
        <span
          style={{
            fontFamily: "'Syne', sans-serif",
            fontSize: 12,
            fontWeight: 700,
            color: "oklch(0.72 0.018 255)",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
          }}
        >
          Mix Console
        </span>
        <div
          style={{ width: 1, height: 16, background: "oklch(0.22 0.03 255)" }}
        />
        <div style={{ display: "flex", gap: 6 }}>
          {EQ_BAND_COLORS.map((c, i) => (
            <div
              key={EQ_BAND_LABELS[i]}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                fontFamily: "'DM Mono', monospace",
                fontSize: 8,
                color: c,
                letterSpacing: "0.08em",
              }}
            >
              <div
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: c,
                }}
              />
              {EQ_BAND_LABELS[i]}
            </div>
          ))}
        </div>
        <div
          style={{
            marginLeft: "auto",
            fontFamily: "'DM Mono', monospace",
            fontSize: 8,
            color: "oklch(0.35 0.02 255)",
          }}
        >
          {NUM_TRACKS} CHANNELS
        </div>
      </div>

      {/* Channel strips area */}
      <div
        style={{
          flex: 1,
          overflowX: "auto",
          overflowY: "auto",
          padding: "10px 12px",
          display: "flex",
          gap: 6,
          alignItems: "flex-start",
        }}
      >
        {Array.from({ length: NUM_TRACKS }, (_, i) => (
          <ChannelStrip
            key={TRACK_NAMES[i]}
            trackIdx={i}
            name={TRACK_NAMES[i]}
            color={TRACK_COLORS[i]}
            state={trackStates[i]}
            eqBands={trackEQ[i]}
            reverbSend={reverbSends[i]}
            delaySend={delaySends[i]}
            onMute={() => setTrackMuted(i, !trackStates[i].muted)}
            onSolo={() => setTrackSoloed(i, !trackStates[i].soloed)}
            onVolume={(v) => setTrackVolume(i, v)}
            onEQBand={(bi, p) => setEQBand(i, bi, p)}
            onReverbSend={(v) => setReverbSend(i, v)}
            onDelaySend={(v) => setDelaySend(i, v)}
          />
        ))}

        {/* Divider */}
        <div
          style={{
            width: 1,
            alignSelf: "stretch",
            background: "oklch(0.22 0.030 255)",
            margin: "0 4px",
          }}
        />

        {/* Master */}
        <MasterStrip volume={masterVolume} onVolume={setMasterVolume} />
      </div>
    </div>
  );
}
