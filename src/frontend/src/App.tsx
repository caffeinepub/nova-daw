import type { Clip, Track } from "@/backend";
import { ArrangementCanvas } from "@/components/daw/ArrangementCanvas";
import { ComingSoon } from "@/components/daw/ComingSoon";
import { MixView } from "@/components/daw/MixView";
import { PianoRoll } from "@/components/daw/PianoRoll";
import { SessionView } from "@/components/daw/SessionView";
import { StatusBar } from "@/components/daw/StatusBar";
import { TopBar } from "@/components/daw/TopBar";
import { TrackSidebar } from "@/components/daw/TrackSidebar";
import { type DAWView, ViewTabs } from "@/components/daw/ViewTabs";
import { LandingPage } from "@/components/landing/LandingPage";
import { AudioEngineProvider } from "@/contexts/AudioEngineContext";
import { TransportProvider } from "@/contexts/TransportContext";
import { useActor } from "@/hooks/useActor";
import { useDAWData } from "@/hooks/useQueries";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function DAWLayout() {
  const { actor, isFetching } = useActor();
  const { dataQuery, seedMutation } = useDAWData();

  const [activeView, setActiveView] = useState<DAWView>("arrange");
  const [pianoRollOpen, setPianoRollOpen] = useState(false);
  const [selectedTrackId, setSelectedTrackId] = useState<bigint | null>(null);

  const seedRef = useRef(seedMutation);
  seedRef.current = seedMutation;

  useEffect(() => {
    const seed = seedRef.current;
    if (actor && !isFetching && !seed.isPending && !seed.isSuccess) {
      seed.mutate();
    }
  }, [actor, isFetching]);

  const dawData = dataQuery.data;
  const isLoading = dataQuery.isLoading || seedMutation.isPending;

  const project = dawData?.project ?? null;
  const tracks: Track[] = dawData?.tracks ?? [];
  const clipsByTrackId: Map<string, Clip[]> =
    dawData?.clipsByTrackId ?? new Map();

  useEffect(() => {
    if (tracks.length > 0 && selectedTrackId === null) {
      setSelectedTrackId(tracks[0].id);
    }
  }, [tracks, selectedTrackId]);

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) ?? null;

  return (
    <AudioEngineProvider
      activeView={activeView}
      tracks={tracks}
      clipsByTrackId={clipsByTrackId}
    >
      <div
        className="flex flex-col h-screen w-screen overflow-hidden"
        style={{ background: "oklch(var(--nova-bg))" }}
      >
        <TopBar projectName={project?.name ?? "Nebula Beat Alpha"} />
        <ViewTabs activeView={activeView} onViewChange={setActiveView} />

        <main className="flex flex-1 overflow-hidden relative">
          {isLoading && (
            <div
              data-ocid="app.loading_state"
              className="absolute inset-0 z-10 flex items-center justify-center"
              style={{ background: "oklch(0.07 0.010 255 / 0.85)" }}
            >
              <div className="flex flex-col items-center gap-3">
                <Loader2
                  size={32}
                  className="animate-spin"
                  style={{ color: "oklch(var(--nova-accent))" }}
                />
                <span
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 11,
                    color: "oklch(var(--nova-text-muted))",
                    letterSpacing: "0.12em",
                  }}
                >
                  LOADING PROJECT...
                </span>
              </div>
            </div>
          )}

          {activeView === "arrange" ? (
            <>
              <TrackSidebar
                tracks={tracks}
                projectName={project?.name ?? "Nebula Beat Alpha"}
                selectedTrackId={selectedTrackId}
                onSelectTrack={setSelectedTrackId}
              />
              <ArrangementCanvas
                tracks={tracks}
                clipsByTrackId={clipsByTrackId}
              />
            </>
          ) : activeView === "session" ? (
            <SessionView />
          ) : activeView === "mix" ? (
            <MixView />
          ) : (
            <ComingSoon
              view={
                activeView as Exclude<DAWView, "arrange" | "session" | "mix">
              }
            />
          )}
        </main>

        {activeView === "arrange" && (
          <PianoRoll
            isOpen={pianoRollOpen}
            onToggle={() => setPianoRollOpen((v) => !v)}
          />
        )}

        <StatusBar project={project} selectedTrack={selectedTrack} />
      </div>
    </AudioEngineProvider>
  );
}

export default function App() {
  const [launched, setLaunched] = useState(false);

  if (!launched) {
    return <LandingPage onLaunch={() => setLaunched(true)} />;
  }

  return (
    <TransportProvider>
      <DAWLayout />
    </TransportProvider>
  );
}
