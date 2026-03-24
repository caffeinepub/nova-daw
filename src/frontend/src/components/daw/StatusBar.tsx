import type { Project, Track } from "@/backend";
import { useTransport } from "@/contexts/TransportContext";

interface StatusBarProps {
  project: Project | null;
  selectedTrack: Track | null;
}

function now() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function StatusBar({ project, selectedTrack }: StatusBarProps) {
  const { bpm, isPlaying } = useTransport();
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="flex items-center justify-between px-3 shrink-0 border-t"
      style={{
        height: 26,
        background: "oklch(var(--nova-surface2))",
        borderColor: "oklch(var(--nova-border))",
      }}
    >
      <div className="flex items-center gap-3">
        {/* Status dot */}
        <div className="flex items-center gap-1.5">
          <div
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: isPlaying
                ? "oklch(var(--nova-green))"
                : "oklch(0.40 0.05 145)",
              boxShadow: isPlaying
                ? "0 0 6px oklch(var(--nova-green) / 0.6)"
                : "none",
              transition: "all 0.2s",
            }}
          />
          <span
            style={{
              fontFamily: "'DM Mono', monospace",
              fontSize: 10,
              color: isPlaying
                ? "oklch(var(--nova-green))"
                : "oklch(var(--nova-text-muted))",
            }}
          >
            {isPlaying ? "PLAYING" : "READY"}
          </span>
        </div>

        <Divider />

        <StatusItem label="BPM" value={`${bpm.toFixed(2)}`} />
        <Divider />
        <StatusItem label="KEY" value={project?.key ?? "C Maj"} />
        <Divider />
        <StatusItem label="SIG" value={project?.timeSignature ?? "4/4"} />
        {selectedTrack && (
          <>
            <Divider />
            <StatusItem label="TRACK" value={selectedTrack.name} />
          </>
        )}
      </div>

      <div className="flex items-center gap-3">
        <StatusItem label="" value={now()} />
        <Divider />
        <a
          href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: 9,
            color: "oklch(var(--nova-text-muted))",
            textDecoration: "none",
            letterSpacing: "0.04em",
          }}
        >
          © {currentYear} · Built with ♥ using caffeine.ai
        </a>
      </div>
    </footer>
  );
}

function Divider() {
  return (
    <div
      style={{
        width: 1,
        height: 12,
        background: "oklch(var(--nova-border))",
      }}
    />
  );
}

function StatusItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1">
      {label && (
        <span
          style={{
            fontFamily: "'DM Mono', monospace",
            fontSize: 9,
            color: "oklch(var(--nova-text-muted))",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
          }}
        >
          {label}
        </span>
      )}
      <span
        style={{
          fontFamily: "'DM Mono', monospace",
          fontSize: 10,
          color: "oklch(var(--nova-text-sec))",
        }}
      >
        {value}
      </span>
    </div>
  );
}
