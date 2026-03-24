import { cn } from "@/lib/utils";

export type DAWView =
  | "arrange"
  | "session"
  | "mix"
  | "score"
  | "performance"
  | "cloud"
  | "export";

const TABS: { id: DAWView; label: string }[] = [
  { id: "arrange", label: "Arrange" },
  { id: "session", label: "Session" },
  { id: "mix", label: "Mix" },
  { id: "score", label: "Score" },
  { id: "performance", label: "Performance" },
  { id: "cloud", label: "Cloud" },
  { id: "export", label: "Export" },
];

interface ViewTabsProps {
  activeView: DAWView;
  onViewChange(view: DAWView): void;
}

export function ViewTabs({ activeView, onViewChange }: ViewTabsProps) {
  return (
    <nav
      className="flex items-center shrink-0 px-4 border-b no-select"
      style={{
        height: 34,
        background: "oklch(var(--nova-surface))",
        borderColor: "oklch(var(--nova-border))",
      }}
      aria-label="DAW views"
    >
      {TABS.map((tab) => {
        const isActive = tab.id === activeView;
        return (
          <button
            type="button"
            key={tab.id}
            data-ocid={`view.${tab.id}.tab`}
            onClick={() => onViewChange(tab.id)}
            className={cn(
              "relative h-full px-4 text-xs font-medium tracking-wide transition-colors",
            )}
            style={{
              color: isActive
                ? "oklch(var(--nova-accent))"
                : "oklch(var(--nova-text-muted))",
              fontFamily: "'DM Sans', sans-serif",
              fontSize: 12,
              letterSpacing: "0.06em",
            }}
            aria-current={isActive ? "page" : undefined}
          >
            {tab.label}
            {isActive && (
              <span
                className="absolute bottom-0 left-2 right-2 h-0.5 rounded-t"
                style={{ background: "oklch(var(--nova-accent))" }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
