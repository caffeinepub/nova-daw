import {
  type ArrangeClip,
  EQ_BAND_DEFAULTS,
  NUM_TRACKS,
  audioEngine,
} from "@/audio/AudioEngine";
import type { Clip, Track } from "@/backend";
import { useTransport } from "@/contexts/TransportContext";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export interface TrackState {
  muted: boolean;
  soloed: boolean;
  volume: number; // 0–100
  clipActive: boolean;
}

export interface EQBand {
  freq: number;
  gain: number;
  q: number;
}

interface AudioEngineContextValue {
  isAudioReady: boolean;
  trackStates: TrackState[];
  setTrackMuted: (idx: number, muted: boolean) => void;
  setTrackSoloed: (idx: number, soloed: boolean) => void;
  setTrackVolume: (idx: number, vol: number) => void;
  setClipActive: (idx: number, active: boolean) => void;
  resumeAudio: () => Promise<void>;
  // EQ
  trackEQ: EQBand[][];
  setEQBand: (
    trackIdx: number,
    bandIdx: number,
    params: Partial<EQBand>,
  ) => void;
  // Sends
  reverbSends: number[];
  delaySends: number[];
  setReverbSend: (trackIdx: number, amount: number) => void;
  setDelaySend: (trackIdx: number, amount: number) => void;
  // Master
  masterVolume: number;
  setMasterVolume: (vol: number) => void;
}

const defaultTrackStates: TrackState[] = Array.from(
  { length: NUM_TRACKS },
  () => ({
    muted: false,
    soloed: false,
    volume: 80,
    clipActive: false,
  }),
);

const defaultTrackEQ: EQBand[][] = Array.from({ length: NUM_TRACKS }, () =>
  EQ_BAND_DEFAULTS.map((b) => ({ freq: b.freq, gain: b.gain, q: b.q })),
);

const AudioEngineContext = createContext<AudioEngineContextValue>(null!);
export const useAudioEngine = () => useContext(AudioEngineContext);

interface AudioEngineProviderProps {
  children: React.ReactNode;
  activeView: string;
  tracks: Track[];
  clipsByTrackId: Map<string, Clip[]>;
}

export function AudioEngineProvider({
  children,
  activeView,
  tracks,
  clipsByTrackId,
}: AudioEngineProviderProps) {
  const { isPlaying, bpm, currentBar, totalBars, isLooping } = useTransport();
  const [isAudioReady, setIsAudioReady] = useState(false);
  const [trackStates, setTrackStates] =
    useState<TrackState[]>(defaultTrackStates);
  const [trackEQ, setTrackEQState] = useState<EQBand[][]>(defaultTrackEQ);
  const [reverbSends, setReverbSendsState] = useState<number[]>(
    Array(NUM_TRACKS).fill(0),
  );
  const [delaySends, setDelaySendsState] = useState<number[]>(
    Array(NUM_TRACKS).fill(0),
  );
  const [masterVolume, setMasterVolumeState] = useState(0.7);

  const prevPlayingRef = useRef(false);
  const prevBpmRef = useRef(bpm);
  const trackStatesRef = useRef(trackStates);
  trackStatesRef.current = trackStates;

  // Keep refs to avoid stale closures without triggering re-renders
  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const clipsByTrackIdRef = useRef(clipsByTrackId);
  clipsByTrackIdRef.current = clipsByTrackId;
  const currentBarRef2 = useRef(currentBar);
  currentBarRef2.current = currentBar;
  const totalBarsRef = useRef(totalBars);
  totalBarsRef.current = totalBars;
  const isLoopingRef2 = useRef(isLooping);
  isLoopingRef2.current = isLooping;

  const buildArrangeClips = useCallback((): ArrangeClip[][] => {
    const t = tracksRef.current;
    const cMap = clipsByTrackIdRef.current;
    return Array.from({ length: NUM_TRACKS }, (_, i) => {
      const track = t[i];
      if (!track) return [];
      const clips = cMap.get(track.id.toString()) ?? [];
      return clips.map((c) => ({
        startBar: Number(c.startBar),
        lengthBars: Number(c.lengthBars),
      }));
    });
  }, []);

  // Unlock audio on first interaction
  useEffect(() => {
    const unlock = async () => {
      await audioEngine.init();
      setIsAudioReady(audioEngine.isReady);
    };
    document.addEventListener("click", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    return () => {
      document.removeEventListener("click", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, []);

  // Transport play/stop
  useEffect(() => {
    if (isPlaying === prevPlayingRef.current) return;
    prevPlayingRef.current = isPlaying;
    if (isPlaying) {
      audioEngine.init().then(() => {
        setIsAudioReady(audioEngine.isReady);
        if (activeViewRef.current === "arrange") {
          const clips = buildArrangeClips();
          audioEngine.setArrangeClips(
            clips,
            currentBarRef2.current,
            totalBarsRef.current,
            isLoopingRef2.current,
          );
          audioEngine.startArrange(bpm);
        } else {
          audioEngine.start(bpm);
        }
      });
    } else {
      audioEngine.stop();
    }
  }, [isPlaying, bpm, buildArrangeClips]);

  // BPM changes
  useEffect(() => {
    if (bpm === prevBpmRef.current) return;
    prevBpmRef.current = bpm;
    if (isPlaying) {
      audioEngine.stop();
      if (activeViewRef.current === "arrange") {
        const clips = buildArrangeClips();
        audioEngine.setArrangeClips(
          clips,
          currentBarRef2.current,
          totalBarsRef.current,
          isLoopingRef2.current,
        );
        audioEngine.startArrange(bpm);
      } else {
        audioEngine.start(bpm);
      }
    } else {
      audioEngine.setBpm(bpm);
    }
  }, [bpm, isPlaying, buildArrangeClips]);

  // Sync arrange clips when tracks/clips change while playing in arrange mode
  useEffect(() => {
    if (isPlaying && activeViewRef.current === "arrange") {
      const clips = buildArrangeClips();
      audioEngine.setArrangeClips(
        clips,
        currentBarRef2.current,
        totalBarsRef.current,
        isLoopingRef2.current,
      );
    }
    // biome-ignore lint/correctness/useExhaustiveDependencies: tracks/clipsByTrackId read via refs
  }, [isPlaying, buildArrangeClips]);

  const setTrackMuted = useCallback((idx: number, muted: boolean) => {
    setTrackStates((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], muted };
      return next;
    });
    audioEngine.setTrackMuted(idx, muted);
  }, []);

  const setTrackSoloed = useCallback((idx: number, soloed: boolean) => {
    setTrackStates((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], soloed };
      return next;
    });
    audioEngine.setTrackSoloed(idx, soloed);
  }, []);

  const setTrackVolume = useCallback((idx: number, vol: number) => {
    setTrackStates((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], volume: vol };
      return next;
    });
    audioEngine.setTrackVolume(idx, vol);
  }, []);

  const setClipActive = useCallback(
    (idx: number, active: boolean) => {
      setTrackStates((prev) => {
        const next = [...prev];
        next[idx] = { ...next[idx], clipActive: active };
        return next;
      });
      audioEngine.setClipActive(idx, active);

      if (active) {
        audioEngine.init().then(() => {
          setIsAudioReady(audioEngine.isReady);
          if (!isPlaying) {
            audioEngine.startSession(bpm);
          }
        });
      } else {
        const states = trackStatesRef.current;
        const anyActive = states.some((s, i) =>
          i === idx ? false : s.clipActive,
        );
        if (!anyActive && !isPlaying) {
          audioEngine.stop();
        }
      }
    },
    [bpm, isPlaying],
  );

  const setEQBand = useCallback(
    (trackIdx: number, bandIdx: number, params: Partial<EQBand>) => {
      setTrackEQState((prev) => {
        const next = prev.map((row) => [...row]);
        next[trackIdx][bandIdx] = { ...next[trackIdx][bandIdx], ...params };
        return next;
      });
      audioEngine.setEQBand(trackIdx, bandIdx, params);
    },
    [],
  );

  const setReverbSend = useCallback((trackIdx: number, amount: number) => {
    setReverbSendsState((prev) => {
      const next = [...prev];
      next[trackIdx] = amount;
      return next;
    });
    audioEngine.setReverbSend(trackIdx, amount);
  }, []);

  const setDelaySend = useCallback((trackIdx: number, amount: number) => {
    setDelaySendsState((prev) => {
      const next = [...prev];
      next[trackIdx] = amount;
      return next;
    });
    audioEngine.setDelaySend(trackIdx, amount);
  }, []);

  const setMasterVolume = useCallback((vol: number) => {
    setMasterVolumeState(vol);
    audioEngine.setMasterVolume(vol);
  }, []);

  const resumeAudio = useCallback(async () => {
    await audioEngine.init();
    setIsAudioReady(audioEngine.isReady);
  }, []);

  return (
    <AudioEngineContext.Provider
      value={{
        isAudioReady,
        trackStates,
        setTrackMuted,
        setTrackSoloed,
        setTrackVolume,
        setClipActive,
        resumeAudio,
        trackEQ,
        setEQBand,
        reverbSends,
        delaySends,
        setReverbSend,
        setDelaySend,
        masterVolume,
        setMasterVolume,
      }}
    >
      {children}
    </AudioEngineContext.Provider>
  );
}
