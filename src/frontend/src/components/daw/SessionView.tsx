import {
  TRACK_BASS,
  TRACK_CHORDS,
  TRACK_HIHAT,
  TRACK_KICK,
  TRACK_SNARE,
  TRACK_SYNTH,
} from "@/audio/AudioEngine";
import { Slider } from "@/components/ui/slider";
import { useAudioEngine } from "@/contexts/AudioEngineContext";
import { useCallback, useState } from "react";

type ClipState = "empty" | "filled" | "playing" | "recording";

interface Clip {
  name: string;
  state: ClipState;
}

interface TrackDef {
  name: string;
  color: string;
  type: "drum" | "synth";
  audioIdx: number;
}

const TRACKS: TrackDef[] = [
  {
    name: "Kick",
    color: "oklch(0.65 0.22 25)",
    type: "drum",
    audioIdx: TRACK_KICK,
  },
  {
    name: "Snare",
    color: "oklch(0.65 0.20 340)",
    type: "drum",
    audioIdx: TRACK_SNARE,
  },
  {
    name: "Hi-Hat",
    color: "oklch(0.70 0.18 200)",
    type: "drum",
    audioIdx: TRACK_HIHAT,
  },
  {
    name: "Bass",
    color: "oklch(0.60 0.22 160)",
    type: "synth",
    audioIdx: TRACK_BASS,
  },
  {
    name: "Synth Lead",
    color: "oklch(0.65 0.25 285)",
    type: "synth",
    audioIdx: TRACK_SYNTH,
  },
  {
    name: "Chords",
    color: "oklch(0.65 0.22 60)",
    type: "synth",
    audioIdx: TRACK_CHORDS,
  },
];

const SCENES = [
  "Intro",
  "Verse 1",
  "Pre-Chorus",
  "Chorus",
  "Verse 2",
  "Bridge",
  "Drop",
  "Outro",
];

const CLIP_NAMES: Record<string, string[]> = {
  Kick: [
    "4-beat",
    "Stomp",
    "Pump",
    "Main",
    "Drive",
    "Punch",
    "Groove",
    "Outro",
  ],
  Snare: ["", "Crack", "Fill 1", "Main", "Groove A", "Half", "Roll", "Fade"],
  "Hi-Hat": ["", "", "16th", "8th", "Open A", "Pedal", "", ""],
  Bass: ["Root", "Walk", "", "Riff A", "Deep", "", "Drop B", ""],
  "Synth Lead": ["", "", "Motif A", "Hook", "", "", "Lead B", "Fade"],
  Chords: ["", "Pad A", "Stab", "Full", "Arp", "Swell", "", ""],
};

const INITIAL_FILLED: Record<string, number[]> = {
  Kick: [0, 1, 2, 3, 4, 5, 6, 7],
  Snare: [1, 2, 3, 4, 5, 6, 7],
  "Hi-Hat": [2, 3, 4, 5, 6],
  Bass: [0, 1, 3, 4, 6],
  "Synth Lead": [2, 3, 6, 7],
  Chords: [1, 2, 3, 4, 5],
};

function initGrid(): Clip[][] {
  return TRACKS.map((track) => {
    const filledScenes = new Set(INITIAL_FILLED[track.name] ?? []);
    return SCENES.map((_, sceneIdx) => {
      if (filledScenes.has(sceneIdx)) {
        return {
          name: CLIP_NAMES[track.name]?.[sceneIdx] || "Clip",
          state: "filled" as ClipState,
        };
      }
      return { name: "", state: "empty" as ClipState };
    });
  });
}

interface TrackMeta {
  muted: boolean;
  soloed: boolean;
  armed: boolean;
}

const pulseStyle = (color: string): React.CSSProperties => ({
  animation: "clip-pulse 1s ease-in-out infinite",
  boxShadow: `0 0 0 1.5px ${color}`,
});

const recordingPulseStyle = (): React.CSSProperties => ({
  animation: "clip-pulse-red 1s ease-in-out infinite",
  boxShadow: "0 0 0 1.5px oklch(0.57 0.22 24)",
});

export function SessionView() {
  const [grid, setGrid] = useState<Clip[][]>(initGrid);
  const [trackMeta, setTrackMeta] = useState<TrackMeta[]>(
    TRACKS.map(() => ({ muted: false, soloed: false, armed: false })),
  );
  const [volume, setVolume] = useState([75]);
  const { setTrackMuted, setTrackSoloed, setClipActive } = useAudioEngine();

  const toggleClip = useCallback(
    (trackIdx: number, sceneIdx: number) => {
      setGrid((prev) => {
        const next = prev.map((row) => row.map((c) => ({ ...c })));
        const clip = next[trackIdx][sceneIdx];
        if (clip.state === "empty") return prev;
        if (clip.state === "playing") {
          clip.state = "filled";
          setClipActive(TRACKS[trackIdx].audioIdx, false);
          return next;
        }
        for (const c of next[trackIdx])
          if (c.state === "playing") c.state = "filled";
        clip.state = "playing";
        setClipActive(TRACKS[trackIdx].audioIdx, true);
        return next;
      });
    },
    [setClipActive],
  );

  const launchSceneRow = useCallback((sceneIdx: number) => {
    setGrid((prev) => {
      const next = prev.map((row) => row.map((c) => ({ ...c })));
      for (const row of next) {
        for (const c of row) if (c.state === "playing") c.state = "filled";
        if (row[sceneIdx].state === "filled") row[sceneIdx].state = "playing";
      }
      return next;
    });
  }, []);

  const stopAll = useCallback(() => {
    setGrid((prev) =>
      prev.map((row) =>
        row.map((c) =>
          c.state === "playing" ? { ...c, state: "filled" as ClipState } : c,
        ),
      ),
    );
  }, []);

  const toggleMute = useCallback(
    (i: number) => {
      setTrackMeta((prev) => {
        const next = prev.map((m, idx) =>
          idx === i ? { ...m, muted: !m.muted } : m,
        );
        setTrackMuted(TRACKS[i].audioIdx, next[i].muted);
        return next;
      });
    },
    [setTrackMuted],
  );

  const toggleSolo = useCallback(
    (i: number) => {
      setTrackMeta((prev) => {
        const next = prev.map((m, idx) =>
          idx === i ? { ...m, soloed: !m.soloed } : m,
        );
        setTrackSoloed(TRACKS[i].audioIdx, next[i].soloed);
        return next;
      });
    },
    [setTrackSoloed],
  );

  const toggleArm = (i: number) =>
    setTrackMeta((prev) =>
      prev.map((m, idx) => (idx === i ? { ...m, armed: !m.armed } : m)),
    );

  const CELL_W = 80;
  const CELL_H = 52;

  return (
    <>
      <style>{`
        @keyframes clip-pulse {
          0%, 100% { box-shadow: 0 0 0 1.5px oklch(0.65 0.22 255); }
          50% { box-shadow: 0 0 0 3px oklch(0.65 0.22 255), 0 0 12px oklch(0.65 0.22 255 / 40%); }
        }
        @keyframes clip-pulse-red {
          0%, 100% { box-shadow: 0 0 0 1.5px oklch(0.57 0.22 24); }
          50% { box-shadow: 0 0 0 3px oklch(0.57 0.22 24), 0 0 12px oklch(0.57 0.22 24 / 40%); }
        }
        .clip-cell:hover .clip-plus { opacity: 1 !important; }
      `}</style>

      <div
        className="flex flex-col flex-1 overflow-hidden"
        style={{
          background: "oklch(0.08 0.01 255)",
          fontFamily: "'DM Sans', sans-serif",
        }}
        data-ocid="session.panel"
      >
        <div className="flex-1 overflow-auto">
          <div
            style={{
              minWidth: 180 + CELL_W * SCENES.length + 88,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Scene header */}
            <div
              className="flex sticky top-0 z-10"
              style={{ background: "oklch(0.08 0.01 255)" }}
            >
              <div
                style={{
                  width: 180,
                  flexShrink: 0,
                  borderRight: "1px solid oklch(0.18 0.01 255)",
                  borderBottom: "1px solid oklch(0.18 0.01 255)",
                  padding: "8px 12px",
                }}
              >
                <span
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 10,
                    color: "oklch(0.45 0.01 255)",
                    letterSpacing: "0.1em",
                  }}
                >
                  SESSION VIEW
                </span>
              </div>
              {SCENES.map((scene) => (
                <div
                  key={scene}
                  style={{
                    width: CELL_W,
                    flexShrink: 0,
                    height: 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRight: "1px solid oklch(0.18 0.01 255)",
                    borderBottom: "1px solid oklch(0.18 0.01 255)",
                    background: "oklch(0.11 0.01 255)",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "'DM Mono', monospace",
                      fontSize: 10,
                      color: "oklch(0.55 0.01 255)",
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                    }}
                  >
                    {scene}
                  </span>
                </div>
              ))}
              <div
                style={{
                  width: 88,
                  flexShrink: 0,
                  height: 40,
                  borderBottom: "1px solid oklch(0.18 0.01 255)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 10,
                    color: "oklch(0.45 0.01 255)",
                    letterSpacing: "0.08em",
                  }}
                >
                  LAUNCH
                </span>
              </div>
            </div>

            {/* Track rows */}
            {TRACKS.map((track, ti) => {
              const meta = trackMeta[ti];
              return (
                <div
                  key={track.name}
                  className="flex"
                  style={{ borderBottom: "1px solid oklch(0.14 0.01 255)" }}
                >
                  {/* Track header */}
                  <div
                    style={{
                      width: 180,
                      flexShrink: 0,
                      height: CELL_H,
                      display: "flex",
                      alignItems: "center",
                      padding: "0 10px",
                      gap: 8,
                      borderRight: "1px solid oklch(0.18 0.01 255)",
                      background: "oklch(0.10 0.01 255)",
                    }}
                  >
                    <div
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        background: track.color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        flex: 1,
                        fontSize: 12,
                        fontWeight: 500,
                        color: meta.muted
                          ? "oklch(0.40 0.01 255)"
                          : "oklch(0.88 0.01 255)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {track.name}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        data-ocid={`session.track.toggle.${ti + 1}`}
                        onClick={() => toggleMute(ti)}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 3,
                          border: "none",
                          cursor: "pointer",
                          fontFamily: "'DM Mono', monospace",
                          fontSize: 9,
                          fontWeight: 600,
                          background: meta.muted
                            ? "oklch(0.82 0.15 87)"
                            : "oklch(0.18 0.01 255)",
                          color: meta.muted
                            ? "oklch(0.10 0.01 255)"
                            : "oklch(0.50 0.01 255)",
                        }}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        data-ocid={`session.track.toggle.${ti + 1}`}
                        onClick={() => toggleSolo(ti)}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 3,
                          border: "none",
                          cursor: "pointer",
                          fontFamily: "'DM Mono', monospace",
                          fontSize: 9,
                          fontWeight: 600,
                          background: meta.soloed
                            ? "oklch(0.74 0.1 204)"
                            : "oklch(0.18 0.01 255)",
                          color: meta.soloed
                            ? "oklch(0.10 0.01 255)"
                            : "oklch(0.50 0.01 255)",
                        }}
                      >
                        S
                      </button>
                      <button
                        type="button"
                        data-ocid={`session.track.toggle.${ti + 1}`}
                        onClick={() => toggleArm(ti)}
                        style={{
                          width: 22,
                          height: 18,
                          borderRadius: 3,
                          border: "none",
                          cursor: "pointer",
                          fontFamily: "'DM Mono', monospace",
                          fontSize: 9,
                          fontWeight: 600,
                          background: meta.armed
                            ? "oklch(0.57 0.22 24)"
                            : "oklch(0.18 0.01 255)",
                          color: meta.armed
                            ? "oklch(0.95 0.01 255)"
                            : "oklch(0.50 0.01 255)",
                        }}
                      >
                        ARM
                      </button>
                    </div>
                  </div>

                  {/* Clip cells */}
                  {grid[ti].map((clip, si) => {
                    const isPlayingClip = clip.state === "playing";
                    const isRecordingClip = clip.state === "recording";
                    const isFilled = clip.state === "filled";
                    let bg = "oklch(0.12 0.01 255)";
                    let border = "oklch(0.18 0.01 255)";
                    let textColor = "oklch(0.45 0.01 255)";
                    let extraStyle: React.CSSProperties = {};
                    if (isPlayingClip) {
                      bg = `color-mix(in oklch, ${track.color} 40%, oklch(0.08 0.01 255))`;
                      border = track.color;
                      textColor = track.color;
                      extraStyle = pulseStyle(track.color);
                    } else if (isRecordingClip) {
                      bg = "oklch(0.14 0.10 24)";
                      border = "oklch(0.57 0.22 24)";
                      textColor = "oklch(0.80 0.10 24)";
                      extraStyle = recordingPulseStyle();
                    } else if (isFilled) {
                      bg = `color-mix(in oklch, ${track.color} 20%, oklch(0.08 0.01 255))`;
                      border = track.color;
                      textColor = "oklch(0.78 0.01 255)";
                    }
                    return (
                      <button
                        type="button"
                        key={`${track.name}-${SCENES[si]}`}
                        className="clip-cell"
                        data-ocid={`session.clip.${ti + 1}.${si + 1}`}
                        onClick={() => toggleClip(ti, si)}
                        style={{
                          width: CELL_W,
                          height: CELL_H,
                          flexShrink: 0,
                          position: "relative",
                          background: bg,
                          border: `1px solid ${border}`,
                          cursor:
                            clip.state === "empty" ? "default" : "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                          transition: "background 0.15s",
                          borderRadius: 0,
                          padding: 0,
                          ...extraStyle,
                        }}
                      >
                        {clip.state === "empty" ? (
                          <span
                            className="clip-plus"
                            style={{
                              opacity: 0,
                              fontSize: 16,
                              color: "oklch(0.35 0.01 255)",
                              transition: "opacity 0.15s",
                              userSelect: "none",
                            }}
                          >
                            +
                          </span>
                        ) : (
                          <>
                            {isPlayingClip && (
                              <span
                                style={{
                                  position: "absolute",
                                  top: 4,
                                  right: 5,
                                  fontSize: 8,
                                  color: textColor,
                                }}
                              >
                                ▶
                              </span>
                            )}
                            {isRecordingClip && (
                              <span
                                style={{
                                  position: "absolute",
                                  top: 4,
                                  right: 5,
                                  fontSize: 8,
                                  color: "oklch(0.80 0.10 24)",
                                }}
                              >
                                ●
                              </span>
                            )}
                            <span
                              style={{
                                fontFamily: "'DM Mono', monospace",
                                fontSize: 10,
                                color: textColor,
                                letterSpacing: "0.04em",
                                textAlign: "center",
                                padding: "0 4px",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                maxWidth: "100%",
                              }}
                            >
                              {clip.name}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}

                  {/* Row scene launcher */}
                  <div
                    style={{
                      width: 88,
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "0 8px",
                    }}
                  >
                    <button
                      type="button"
                      data-ocid={`session.scene.button.${ti + 1}`}
                      onClick={() => launchSceneRow(ti)}
                      style={{
                        width: 70,
                        height: 34,
                        borderRadius: 4,
                        border: `1px solid ${track.color}`,
                        background: "oklch(0.12 0.01 255)",
                        cursor: "pointer",
                        fontFamily: "'DM Mono', monospace",
                        fontSize: 10,
                        color: track.color,
                        letterSpacing: "0.06em",
                        transition: "background 0.12s",
                      }}
                      onMouseEnter={(e) => {
                        (
                          e.currentTarget as HTMLButtonElement
                        ).style.background =
                          `color-mix(in oklch, ${track.color} 18%, oklch(0.08 0.01 255))`;
                      }}
                      onMouseLeave={(e) => {
                        (
                          e.currentTarget as HTMLButtonElement
                        ).style.background = "oklch(0.12 0.01 255)";
                      }}
                    >
                      ▶ {track.name.split(" ")[0].substring(0, 5)}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Bottom scene-launch row */}
            <div className="flex">
              <div
                style={{
                  width: 180,
                  flexShrink: 0,
                  height: 44,
                  borderRight: "1px solid oklch(0.18 0.01 255)",
                  borderTop: "1px solid oklch(0.18 0.01 255)",
                  display: "flex",
                  alignItems: "center",
                  paddingLeft: 12,
                }}
              >
                <span
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 10,
                    color: "oklch(0.35 0.01 255)",
                    letterSpacing: "0.08em",
                  }}
                >
                  SCENE LAUNCH ▾
                </span>
              </div>
              {SCENES.map((scene, si) => (
                <button
                  type="button"
                  key={scene}
                  data-ocid={`session.scene.button.${si + 1}`}
                  onClick={() => launchSceneRow(si)}
                  style={{
                    width: CELL_W,
                    flexShrink: 0,
                    height: 44,
                    border: "none",
                    borderRight: "1px solid oklch(0.18 0.01 255)",
                    borderTop: "1px solid oklch(0.18 0.01 255)",
                    background: "oklch(0.13 0.015 255)",
                    cursor: "pointer",
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 10,
                    color: "oklch(0.60 0.01 255)",
                    letterSpacing: "0.06em",
                    transition: "background 0.12s, color 0.12s",
                    borderRadius: 0,
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLButtonElement).style.background =
                      "oklch(0.18 0.015 255)";
                    (e.currentTarget as HTMLButtonElement).style.color =
                      "oklch(0.80 0.01 255)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLButtonElement).style.background =
                      "oklch(0.13 0.015 255)";
                    (e.currentTarget as HTMLButtonElement).style.color =
                      "oklch(0.60 0.01 255)";
                  }}
                >
                  ▶ All
                </button>
              ))}
              <div
                style={{
                  width: 88,
                  flexShrink: 0,
                  borderTop: "1px solid oklch(0.18 0.01 255)",
                }}
              />
            </div>
          </div>
        </div>

        {/* Bottom strip */}
        <div
          style={{
            height: 52,
            borderTop: "1px solid oklch(0.18 0.01 255)",
            background: "oklch(0.10 0.01 255)",
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
            gap: 20,
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            data-ocid="session.stop_all.button"
            onClick={stopAll}
            style={{
              padding: "6px 16px",
              borderRadius: 4,
              border: "1px solid oklch(0.57 0.22 24)",
              background: "oklch(0.14 0.08 24)",
              cursor: "pointer",
              fontFamily: "'DM Mono', monospace",
              fontSize: 11,
              color: "oklch(0.80 0.15 24)",
              letterSpacing: "0.08em",
              transition: "background 0.12s",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background =
                "oklch(0.20 0.12 24)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background =
                "oklch(0.14 0.08 24)";
            }}
          >
            ■ STOP ALL
          </button>

          <div
            className="flex items-center gap-3"
            style={{ flex: 1, maxWidth: 200 }}
          >
            <span
              style={{
                fontFamily: "'DM Mono', monospace",
                fontSize: 10,
                color: "oklch(0.45 0.01 255)",
                letterSpacing: "0.08em",
                whiteSpace: "nowrap",
              }}
            >
              VOL
            </span>
            <Slider
              data-ocid="session.volume.input"
              value={volume}
              onValueChange={setVolume}
              min={0}
              max={100}
              step={1}
              className="flex-1"
            />
            <span
              style={{
                fontFamily: "'DM Mono', monospace",
                fontSize: 10,
                color: "oklch(0.55 0.01 255)",
                minWidth: 28,
                textAlign: "right",
              }}
            >
              {volume[0]}
            </span>
          </div>

          <div
            style={{
              marginLeft: "auto",
              fontFamily: "'DM Mono', monospace",
              fontSize: 10,
              color: "oklch(0.40 0.01 255)",
              letterSpacing: "0.12em",
            }}
          >
            {TRACKS.length} TRACKS · {SCENES.length} SCENES
          </div>
        </div>
      </div>
    </>
  );
}
