import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

interface TransportState {
  isPlaying: boolean;
  isRecording: boolean;
  isLooping: boolean;
  currentBar: number;
  bpm: number;
  totalBars: number;
}

interface TransportActions {
  togglePlay(): void;
  stop(): void;
  toggleRecord(): void;
  toggleLoop(): void;
  setBpm(bpm: number): void;
  seekToBar(bar: number): void;
  goToStart(): void;
}

type Transport = TransportState & TransportActions;

const TransportContext = createContext<Transport>(null!);
export const useTransport = () => useContext(TransportContext);

const TICK_MS = 50;
const BEATS_PER_BAR = 4;
const TOTAL_BARS = 32;

export function TransportProvider({ children }: { children: React.ReactNode }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [currentBar, setCurrentBar] = useState(0);
  const [bpm, setBpmState] = useState(120);

  const currentBarRef = useRef(0);
  const bpmRef = useRef(120);
  const isLoopingRef = useRef(false);
  const intervalRef = useRef<number | null>(null);

  // Keep refs in sync with state
  bpmRef.current = bpm;
  isLoopingRef.current = isLooping;

  const stopInterval = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startInterval = useCallback(() => {
    if (intervalRef.current !== null) return;
    intervalRef.current = window.setInterval(() => {
      const barsPerTick =
        ((TICK_MS / 1000) * (bpmRef.current / 60)) / BEATS_PER_BAR;
      currentBarRef.current += barsPerTick;

      if (currentBarRef.current >= TOTAL_BARS) {
        if (isLoopingRef.current) {
          currentBarRef.current = currentBarRef.current % TOTAL_BARS;
        } else {
          currentBarRef.current = 0;
          setCurrentBar(0);
          setIsPlaying(false);
          clearInterval(intervalRef.current!);
          intervalRef.current = null;
          return;
        }
      }
      setCurrentBar(currentBarRef.current);
    }, TICK_MS);
  }, []);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev) {
        startInterval();
        return true;
      }
      stopInterval();
      return false;
    });
  }, [startInterval, stopInterval]);

  const stop = useCallback(() => {
    stopInterval();
    setIsPlaying(false);
    currentBarRef.current = 0;
    setCurrentBar(0);
  }, [stopInterval]);

  const toggleRecord = useCallback(() => setIsRecording((prev) => !prev), []);

  const toggleLoop = useCallback(() => setIsLooping((prev) => !prev), []);

  const setBpm = useCallback((newBpm: number) => {
    const clamped = Math.max(20, Math.min(300, newBpm));
    setBpmState(clamped);
    bpmRef.current = clamped;
  }, []);

  const seekToBar = useCallback((bar: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_BARS - 0.001, bar));
    currentBarRef.current = clamped;
    setCurrentBar(clamped);
  }, []);

  const goToStart = useCallback(() => seekToBar(0), [seekToBar]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      )
        return;

      switch (e.code) {
        case "Space":
          e.preventDefault();
          togglePlay();
          break;
        case "KeyR":
          toggleRecord();
          break;
        case "KeyL":
          toggleLoop();
          break;
        case "Home":
          e.preventDefault();
          goToStart();
          break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, toggleRecord, toggleLoop, goToStart]);

  // Cleanup on unmount
  useEffect(() => () => stopInterval(), [stopInterval]);

  return (
    <TransportContext.Provider
      value={{
        isPlaying,
        isRecording,
        isLooping,
        currentBar,
        bpm,
        totalBars: TOTAL_BARS,
        togglePlay,
        stop,
        toggleRecord,
        toggleLoop,
        setBpm,
        seekToBar,
        goToStart,
      }}
    >
      {children}
    </TransportContext.Provider>
  );
}
