import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChevronDown,
  ChevronUp,
  Minus,
  MousePointer2,
  Pencil,
  Piano,
  Plus,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const PANEL_HEIGHT = 280;
const KEY_WIDTH = 48;
const NOTE_LANE_HEIGHT = 12;
const VELOCITY_LANE_HEIGHT = 44;
const BAR_WIDTH_BASE = 80;
const BEATS_PER_BAR = 4;
const TOTAL_BARS = 32;
const TOTAL_BEATS = TOTAL_BARS * BEATS_PER_BAR;
const MIDI_MIN = 24; // C1
const MIDI_MAX = 72; // C5
const PITCH_RANGE = MIDI_MAX - MIDI_MIN;
const RESIZE_HANDLE_PX = 6;

interface Note {
  id: number;
  pitch: number;
  start: number;
  len: number;
  vel: number;
}

type ToolMode = "select" | "draw";
type DragKind = "move" | "resize" | "velocity" | null;

let noteIdCounter = 100;

const DEMO_NOTES: Note[] = [
  { id: 1, pitch: 36, start: 0, len: 2, vel: 90 },
  { id: 2, pitch: 38, start: 2, len: 1, vel: 75 },
  { id: 3, pitch: 41, start: 3, len: 1, vel: 80 },
  { id: 4, pitch: 43, start: 4, len: 2, vel: 85 },
  { id: 5, pitch: 36, start: 6, len: 2, vel: 92 },
  { id: 6, pitch: 41, start: 8, len: 1, vel: 78 },
  { id: 7, pitch: 43, start: 9, len: 1, vel: 70 },
  { id: 8, pitch: 45, start: 10, len: 2, vel: 88 },
  { id: 9, pitch: 43, start: 12, len: 2, vel: 82 },
  { id: 10, pitch: 38, start: 14, len: 1, vel: 76 },
  { id: 11, pitch: 36, start: 15, len: 1, vel: 90 },
  { id: 12, pitch: 41, start: 16, len: 2, vel: 83 },
  { id: 13, pitch: 43, start: 18, len: 1, vel: 79 },
  { id: 14, pitch: 48, start: 19, len: 2, vel: 95 },
  { id: 15, pitch: 43, start: 21, len: 1, vel: 77 },
  { id: 16, pitch: 41, start: 22, len: 1, vel: 73 },
  { id: 17, pitch: 36, start: 23, len: 2, vel: 88 },
  { id: 18, pitch: 38, start: 25, len: 1, vel: 80 },
  { id: 19, pitch: 40, start: 26, len: 2, vel: 85 },
  { id: 20, pitch: 36, start: 28, len: 4, vel: 100 },
];

function noteRow(pitch: number): number {
  return PITCH_RANGE - (pitch - MIDI_MIN);
}

function snapQ(value: number, q: number): number {
  return Math.round(value / q) * q;
}

interface PianoKey {
  label: string;
  isBlack: boolean;
  midiNote: number;
  row: number;
}

function buildPianoKeys(): PianoKey[] {
  const CHROMATIC = [
    "C",
    "C#",
    "D",
    "D#",
    "E",
    "F",
    "F#",
    "G",
    "G#",
    "A",
    "A#",
    "B",
  ];
  const BLACK_SET = new Set(["C#", "D#", "F#", "G#", "A#"]);
  const keys: PianoKey[] = [];
  for (let midi = MIDI_MAX; midi >= MIDI_MIN; midi--) {
    const noteName = CHROMATIC[midi % 12];
    const oct = Math.floor(midi / 12) - 1;
    const label = noteName === "C" ? `C${oct}` : "";
    keys.push({
      label,
      isBlack: BLACK_SET.has(noteName),
      midiNote: midi,
      row: noteRow(midi),
    });
  }
  return keys;
}

const PIANO_KEYS = buildPianoKeys();

const NOTE_ROWS = Array.from({ length: PITCH_RANGE + 1 }, (_, i) => ({
  rowIndex: i,
  midiPitch: MIDI_MAX - i,
  isBlack: [1, 3, 6, 8, 10].includes((MIDI_MAX - i) % 12),
}));

interface PianoRollProps {
  isOpen: boolean;
  onToggle(): void;
}

export function PianoRoll({ isOpen, onToggle }: PianoRollProps) {
  const [notes, setNotes] = useState<Note[]>(DEMO_NOTES);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tool, setTool] = useState<ToolMode>("draw");
  const [quantize, setQuantize] = useState<number>(0.5);
  const [zoom, setZoom] = useState<number>(1);
  const [ghostNote, setGhostNote] = useState<{
    pitch: number;
    start: number;
  } | null>(null);

  const BAR_WIDTH = BAR_WIDTH_BASE * zoom;
  const BEAT_W = BAR_WIDTH / BEATS_PER_BAR;

  const noteGridWidth = TOTAL_BEATS * BEAT_W;
  const noteGridHeight = (PITCH_RANGE + 1) * NOTE_LANE_HEIGHT;

  const beatLines = useMemo(
    () =>
      Array.from({ length: TOTAL_BEATS + 1 }, (_, i) => ({
        beatNum: i,
        xPos: i * BEAT_W,
        isBarLine: i % BEATS_PER_BAR === 0,
      })),
    [BEAT_W],
  );

  // Drag state in refs to avoid re-renders
  const dragKind = useRef<DragKind>(null);
  const dragNoteId = useRef<number | null>(null);
  const dragStartX = useRef<number>(0);
  const dragStartY = useRef<number>(0);
  const dragStartNote = useRef<Note | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef<HTMLDivElement>(null);

  // Document-level mousemove/mouseup for drag
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragKind.current) return;

      if (dragKind.current === "velocity") {
        const id = dragNoteId.current;
        if (id === null || !dragStartNote.current) return;
        if (!gridRef.current) return;
        const velRect = gridRef.current.getBoundingClientRect();
        const velLaneTop =
          velRect.top + (noteGridHeight - gridRef.current.scrollTop);
        const velLaneH = VELOCITY_LANE_HEIGHT - 6;
        const relY = e.clientY - velLaneTop;
        const vel = Math.max(
          0,
          Math.min(127, Math.round((1 - relY / velLaneH) * 127)),
        );
        setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, vel } : n)));
        return;
      }

      if (dragKind.current === "move") {
        const id = dragNoteId.current;
        if (id === null || !dragStartNote.current) return;
        const dx = (e.clientX - dragStartX.current) / BEAT_W;
        const dy = (e.clientY - dragStartY.current) / NOTE_LANE_HEIGHT;
        const baseNote = dragStartNote.current;
        const rawStart = baseNote.start + dx;
        const rawPitch = baseNote.pitch - Math.round(dy);
        const newStart = Math.max(0, snapQ(rawStart, quantize));
        const newPitch = Math.max(MIDI_MIN, Math.min(MIDI_MAX, rawPitch));
        setNotes((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, start: newStart, pitch: newPitch } : n,
          ),
        );
        return;
      }

      if (dragKind.current === "resize") {
        const id = dragNoteId.current;
        if (id === null || !dragStartNote.current) return;
        const dx = (e.clientX - dragStartX.current) / BEAT_W;
        const baseNote = dragStartNote.current;
        const rawLen = baseNote.len + dx;
        const newLen = Math.max(quantize, snapQ(rawLen, quantize));
        setNotes((prev) =>
          prev.map((n) => (n.id === id ? { ...n, len: newLen } : n)),
        );
      }
    };

    const onMouseUp = () => {
      dragKind.current = null;
      dragNoteId.current = null;
      dragStartNote.current = null;
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, [BEAT_W, quantize, noteGridHeight]);

  // Keyboard: delete selected note
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedId !== null) {
          setNotes((prev) => prev.filter((n) => n.id !== selectedId));
          setSelectedId(null);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  // Sync piano keyboard scroll with note grid
  const onGridScroll = useCallback(() => {
    if (gridRef.current && keysRef.current) {
      keysRef.current.scrollTop = gridRef.current.scrollTop;
    }
  }, []);

  // Grid mouse down
  const onGridMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button === 2) return;
      if (!gridRef.current) return;

      const rect = gridRef.current.getBoundingClientRect();
      const scrollLeft = gridRef.current.scrollLeft;
      const scrollTop = gridRef.current.scrollTop;
      const x = e.clientX - rect.left + scrollLeft;
      const y = e.clientY - rect.top + scrollTop;

      // Check if in velocity lane
      if (y >= noteGridHeight) {
        const beat = x / BEAT_W;
        let closestId = -1;
        let closestDist = Number.POSITIVE_INFINITY;
        for (const n of notes) {
          const dist = Math.abs(beat - (n.start + n.len / 2));
          if (
            beat >= n.start &&
            beat <= n.start + n.len &&
            dist < closestDist
          ) {
            closestDist = dist;
            closestId = n.id;
          }
        }
        if (closestId >= 0) {
          const found = notes.find((n) => n.id === closestId);
          if (found) {
            dragKind.current = "velocity";
            dragNoteId.current = closestId;
            dragStartNote.current = found;
            dragStartX.current = e.clientX;
            dragStartY.current = e.clientY;
            setSelectedId(closestId);
          }
        }
        return;
      }

      if (tool === "draw") {
        const rawBeat = x / BEAT_W;
        const rowIdx = Math.floor(y / NOTE_LANE_HEIGHT);
        const pitch = Math.max(MIDI_MIN, Math.min(MIDI_MAX, MIDI_MAX - rowIdx));
        const start = Math.max(0, snapQ(rawBeat, quantize));
        const newId = ++noteIdCounter;
        const newNote: Note = {
          id: newId,
          pitch,
          start,
          len: quantize,
          vel: 90,
        };
        dragKind.current = "resize";
        dragNoteId.current = newId;
        dragStartNote.current = newNote;
        dragStartX.current = e.clientX;
        dragStartY.current = e.clientY;
        setSelectedId(newId);
        setNotes((prev) => [...prev, newNote]);
      } else {
        setSelectedId(null);
      }
    },
    [tool, quantize, BEAT_W, notes, noteGridHeight],
  );

  // Note mouse down (select or resize start)
  const onNoteMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>, note: Note) => {
      e.stopPropagation();
      if (e.button === 2) return;

      if (tool === "select") {
        setSelectedId(note.id);
        const rect = (
          e.currentTarget as HTMLDivElement
        ).getBoundingClientRect();
        const isRightEdge = e.clientX >= rect.right - RESIZE_HANDLE_PX;
        dragKind.current = isRightEdge ? "resize" : "move";
        dragNoteId.current = note.id;
        dragStartNote.current = { ...note };
        dragStartX.current = e.clientX;
        dragStartY.current = e.clientY;
      }
    },
    [tool],
  );

  // Right-click to delete
  const onNoteContextMenu = useCallback(
    (e: React.MouseEvent, id: number) => {
      e.preventDefault();
      e.stopPropagation();
      setNotes((prev) => prev.filter((n) => n.id !== id));
      if (selectedId === id) setSelectedId(null);
    },
    [selectedId],
  );

  // Ghost note hover
  const onGridMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (tool !== "draw" || dragKind.current) {
        setGhostNote(null);
        return;
      }
      if (!gridRef.current) return;
      const rect = gridRef.current.getBoundingClientRect();
      const scrollLeft = gridRef.current.scrollLeft;
      const scrollTop = gridRef.current.scrollTop;
      const x = e.clientX - rect.left + scrollLeft;
      const y = e.clientY - rect.top + scrollTop;
      if (y >= noteGridHeight) {
        setGhostNote(null);
        return;
      }
      const rawBeat = x / BEAT_W;
      const rowIdx = Math.floor(y / NOTE_LANE_HEIGHT);
      const pitch = Math.max(MIDI_MIN, Math.min(MIDI_MAX, MIDI_MAX - rowIdx));
      const start = Math.max(0, snapQ(rawBeat, quantize));
      setGhostNote({ pitch, start });
    },
    [tool, BEAT_W, quantize, noteGridHeight],
  );

  const onGridMouseLeave = useCallback(() => setGhostNote(null), []);

  // Cursor style for grid
  const gridCursor = useMemo(() => {
    if (dragKind.current === "resize") return "ew-resize";
    if (dragKind.current === "move") return "grabbing";
    return tool === "draw" ? "crosshair" : "default";
  }, [tool]);

  const quantizeLabel = (q: number) => {
    if (q === 1) return "1/4";
    if (q === 0.5) return "1/8";
    if (q === 0.25) return "1/16";
    if (q === 0.125) return "1/32";
    return "1/8";
  };

  return (
    <div
      style={{
        borderTop: "1px solid oklch(var(--nova-border))",
        background: "oklch(var(--nova-surface))",
        flexShrink: 0,
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3"
        style={{
          height: 28,
          borderBottom: isOpen ? "1px solid oklch(var(--nova-border))" : "none",
          background: "oklch(var(--nova-surface2))",
        }}
      >
        <button
          type="button"
          data-ocid="piano_roll.toggle"
          onClick={onToggle}
          className="flex items-center gap-2 flex-1 h-full hover:opacity-80 transition-opacity text-left"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Collapse piano roll" : "Expand piano roll"}
        >
          <Piano size={12} style={{ color: "oklch(var(--nova-accent))" }} />
          <span
            className="font-semibold uppercase"
            style={{
              color: "oklch(var(--nova-text-sec))",
              fontSize: 10,
              letterSpacing: "0.12em",
              fontFamily: "'DM Mono', monospace",
            }}
          >
            Piano Roll
          </span>
        </button>

        {isOpen && (
          <div className="flex items-center gap-1">
            {/* Tool: Select */}
            <button
              type="button"
              data-ocid="piano_roll.select_button"
              onClick={() => setTool("select")}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors"
              style={{
                background:
                  tool === "select"
                    ? "oklch(var(--nova-accent) / 0.25)"
                    : "transparent",
                border: `1px solid ${
                  tool === "select"
                    ? "oklch(var(--nova-accent))"
                    : "oklch(var(--nova-border))"
                }`,
                color:
                  tool === "select"
                    ? "oklch(var(--nova-accent))"
                    : "oklch(var(--nova-text-muted))",
              }}
              aria-label="Select tool"
              aria-pressed={tool === "select"}
            >
              <MousePointer2 size={10} />
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 9 }}>
                SELECT
              </span>
            </button>

            {/* Tool: Draw */}
            <button
              type="button"
              data-ocid="piano_roll.draw_button"
              onClick={() => setTool("draw")}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors"
              style={{
                background:
                  tool === "draw"
                    ? "oklch(var(--nova-accent) / 0.25)"
                    : "transparent",
                border: `1px solid ${
                  tool === "draw"
                    ? "oklch(var(--nova-accent))"
                    : "oklch(var(--nova-border))"
                }`,
                color:
                  tool === "draw"
                    ? "oklch(var(--nova-accent))"
                    : "oklch(var(--nova-text-muted))",
              }}
              aria-label="Draw tool"
              aria-pressed={tool === "draw"}
            >
              <Pencil size={10} />
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 9 }}>
                DRAW
              </span>
            </button>

            <div
              style={{
                width: 1,
                height: 12,
                background: "oklch(var(--nova-border))",
                margin: "0 2px",
              }}
            />

            {/* Quantize */}
            <Select
              value={quantize.toString()}
              onValueChange={(v) => setQuantize(Number(v))}
            >
              <SelectTrigger
                data-ocid="piano_roll.select"
                className="h-5 px-1.5 rounded"
                style={{
                  border: "1px solid oklch(var(--nova-border))",
                  background: "transparent",
                  color: "oklch(var(--nova-text-muted))",
                  fontFamily: "'DM Mono', monospace",
                  fontSize: 9,
                  width: 44,
                  gap: 2,
                }}
              >
                <SelectValue>{quantizeLabel(quantize)}</SelectValue>
              </SelectTrigger>
              <SelectContent
                style={{
                  background: "oklch(var(--nova-surface2))",
                  border: "1px solid oklch(var(--nova-border))",
                  fontFamily: "'DM Mono', monospace",
                  fontSize: 11,
                }}
              >
                <SelectItem value="1">1/4</SelectItem>
                <SelectItem value="0.5">1/8</SelectItem>
                <SelectItem value="0.25">1/16</SelectItem>
                <SelectItem value="0.125">1/32</SelectItem>
              </SelectContent>
            </Select>

            <div
              style={{
                width: 1,
                height: 12,
                background: "oklch(var(--nova-border))",
                margin: "0 2px",
              }}
            />

            {/* Zoom */}
            <button
              type="button"
              data-ocid="piano_roll.secondary_button"
              onClick={() => setZoom((z) => Math.max(1, z - 1))}
              className="flex items-center justify-center w-4 h-4 rounded hover:bg-white/10 transition-colors"
              style={{
                color: "oklch(var(--nova-text-muted))",
                border: "1px solid oklch(var(--nova-border))",
              }}
              aria-label="Zoom out"
            >
              <Minus size={8} />
            </button>
            <span
              style={{
                fontFamily: "'DM Mono', monospace",
                fontSize: 9,
                color: "oklch(var(--nova-text-muted))",
                minWidth: 16,
                textAlign: "center",
              }}
            >
              {zoom}x
            </span>
            <button
              type="button"
              data-ocid="piano_roll.primary_button"
              onClick={() => setZoom((z) => Math.min(4, z + 1))}
              className="flex items-center justify-center w-4 h-4 rounded hover:bg-white/10 transition-colors"
              style={{
                color: "oklch(var(--nova-text-muted))",
                border: "1px solid oklch(var(--nova-border))",
              }}
              aria-label="Zoom in"
            >
              <Plus size={8} />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onToggle}
          className="flex items-center justify-center w-5 h-5 ml-2 rounded hover:bg-white/10 transition-colors"
          style={{ color: "oklch(var(--nova-text-muted))" }}
          aria-label={isOpen ? "Collapse piano roll" : "Expand piano roll"}
        >
          {isOpen ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
        </button>
      </div>

      {/* Panel */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="piano-roll-content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: PANEL_HEIGHT, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 35 }}
            style={{ overflow: "hidden" }}
          >
            <div
              className="flex"
              style={{ height: PANEL_HEIGHT, overflow: "hidden" }}
            >
              {/* Piano keyboard — no scrollbar, synced via ref */}
              <div
                ref={keysRef}
                className="shrink-0 overflow-y-hidden"
                style={{
                  width: KEY_WIDTH,
                  borderRight: "1px solid oklch(var(--nova-border))",
                  background: "oklch(var(--nova-surface2))",
                }}
              >
                <div
                  style={{
                    height: noteGridHeight + VELOCITY_LANE_HEIGHT,
                    position: "relative",
                  }}
                >
                  {PIANO_KEYS.map((key) => (
                    <div
                      key={`pk-${key.midiNote}`}
                      style={{
                        position: "absolute",
                        top: key.row * NOTE_LANE_HEIGHT,
                        left: 0,
                        right: 0,
                        height: NOTE_LANE_HEIGHT,
                        background: key.isBlack
                          ? "#1A1F2E"
                          : "oklch(var(--nova-surface3))",
                        borderBottom: "1px solid oklch(var(--nova-border))",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        paddingRight: 4,
                        zIndex: key.isBlack ? 2 : 1,
                      }}
                    >
                      {key.label && (
                        <span
                          style={{
                            fontSize: 8,
                            fontFamily: "'DM Mono', monospace",
                            color: "oklch(var(--nova-text-muted))",
                            lineHeight: 1,
                          }}
                        >
                          {key.label}
                        </span>
                      )}
                    </div>
                  ))}
                  <div
                    style={{
                      position: "absolute",
                      top: noteGridHeight,
                      left: 0,
                      right: 0,
                      height: VELOCITY_LANE_HEIGHT,
                      background: "oklch(var(--nova-bg))",
                      borderTop: "1px solid oklch(var(--nova-border))",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 8,
                        fontFamily: "'DM Mono', monospace",
                        color: "oklch(var(--nova-text-muted))",
                        transform: "rotate(-90deg)",
                        letterSpacing: "0.1em",
                      }}
                    >
                      VEL
                    </span>
                  </div>
                </div>
              </div>

              {/* Note grid */}
              <div
                ref={gridRef}
                className="flex-1 overflow-auto"
                onScroll={onGridScroll}
                onMouseDown={onGridMouseDown}
                onMouseMove={onGridMouseMove}
                onMouseLeave={onGridMouseLeave}
                style={{ cursor: gridCursor, userSelect: "none" }}
              >
                <div
                  style={{
                    width: noteGridWidth,
                    height: noteGridHeight + VELOCITY_LANE_HEIGHT,
                    position: "relative",
                  }}
                >
                  {/* Row backgrounds */}
                  {NOTE_ROWS.map((row) => (
                    <div
                      key={`nr-${row.midiPitch}`}
                      style={{
                        position: "absolute",
                        top: row.rowIndex * NOTE_LANE_HEIGHT,
                        left: 0,
                        right: 0,
                        height: NOTE_LANE_HEIGHT,
                        background: row.isBlack
                          ? "oklch(0.10 0.012 255)"
                          : "oklch(var(--nova-bg))",
                        borderBottom: "1px solid oklch(0.15 0.015 255)",
                      }}
                    />
                  ))}

                  {/* Beat lines */}
                  {beatLines.map((beat) => (
                    <div
                      key={`bl-${beat.beatNum}`}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: beat.xPos,
                        width: 1,
                        height: noteGridHeight,
                        background: beat.isBarLine ? "#242C40" : "#1A2030",
                        opacity: beat.isBarLine ? 1 : 0.6,
                        pointerEvents: "none",
                      }}
                    />
                  ))}

                  {/* Ghost note */}
                  {ghostNote && tool === "draw" && (
                    <div
                      style={{
                        position: "absolute",
                        top: noteRow(ghostNote.pitch) * NOTE_LANE_HEIGHT + 1,
                        left: ghostNote.start * BEAT_W,
                        width: Math.max(quantize * BEAT_W - 1, 4),
                        height: NOTE_LANE_HEIGHT - 2,
                        background: "#FF6B5A",
                        borderRadius: 2,
                        opacity: 0.35,
                        border: "1px dashed #FF8875",
                        pointerEvents: "none",
                        zIndex: 3,
                      }}
                    />
                  )}

                  {/* Notes */}
                  {notes.map((note) => {
                    const row = noteRow(note.pitch);
                    const x = note.start * BEAT_W;
                    const w = note.len * BEAT_W - 1;
                    const isSelected = note.id === selectedId;
                    return (
                      <div
                        key={`note-${note.id}`}
                        onMouseDown={(e) => onNoteMouseDown(e, note)}
                        onContextMenu={(e) => onNoteContextMenu(e, note.id)}
                        style={{
                          position: "absolute",
                          top: row * NOTE_LANE_HEIGHT + 1,
                          left: x,
                          width: Math.max(w, 4),
                          height: NOTE_LANE_HEIGHT - 2,
                          background: isSelected ? "#FF8875" : "#FF6B5A",
                          borderRadius: 2,
                          opacity: isSelected ? 1 : 0.85,
                          border: isSelected
                            ? "1px solid #fff"
                            : "1px solid #FF8875",
                          cursor: tool === "select" ? "grab" : "default",
                          zIndex: isSelected ? 5 : 4,
                          pointerEvents: "auto",
                        }}
                        title={`Pitch ${note.pitch} — Vel ${note.vel}`}
                      >
                        {/* Resize handle */}
                        <div
                          style={{
                            position: "absolute",
                            right: 0,
                            top: 0,
                            width: RESIZE_HANDLE_PX,
                            height: "100%",
                            cursor: tool === "select" ? "ew-resize" : "default",
                          }}
                        />
                      </div>
                    );
                  })}

                  {/* Velocity lane */}
                  <div
                    style={{
                      position: "absolute",
                      top: noteGridHeight,
                      left: 0,
                      right: 0,
                      height: VELOCITY_LANE_HEIGHT,
                      background: "oklch(var(--nova-bg))",
                      borderTop: "2px solid oklch(var(--nova-border))",
                    }}
                  >
                    {notes.map((note) => {
                      const x = note.start * BEAT_W + 1;
                      const barH =
                        (note.vel / 127) * (VELOCITY_LANE_HEIGHT - 6);
                      const isSelected = note.id === selectedId;
                      return (
                        <div
                          key={`vel-${note.id}`}
                          style={{
                            position: "absolute",
                            bottom: 3,
                            left: x,
                            width: Math.max(note.len * BEAT_W - 3, 3),
                            height: barH,
                            background: isSelected ? "#FF8875" : "#FF6B5A",
                            borderRadius: "1px 1px 0 0",
                            opacity: isSelected ? 1 : 0.7,
                            cursor: "ns-resize",
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
