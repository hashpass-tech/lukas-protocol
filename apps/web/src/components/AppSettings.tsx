"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { FolderOpen, Languages, Moon, Settings2, Sun } from "lucide-react";
import { DownloadModal } from "@/components/DownloadModal";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Trans, useTrans } from "@/components/Trans";

type SettingsControlsProps = {
  onOpenResources: () => void;
};

type AppSettingsProps = {
  variant?: "dropdown" | "panel";
};

function SettingsControls({ onOpenResources }: SettingsControlsProps) {
  const { resolvedTheme, setTheme, theme } = useTheme();
  const { t } = useTrans();
  const settingsId = useId();
  const isDark = (resolvedTheme ?? theme) === "dark";

  const optionClassName =
    "flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-4">
      <section aria-labelledby={`${settingsId}-language-label`}>
        <h3
          id={`${settingsId}-language-label`}
          className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          <Languages className="h-3.5 w-3.5" aria-hidden="true" />
          {t("settings.language", "Language")}
        </h3>
        <LanguageSwitcher ariaLabel={t("settings.language", "Language")} />
      </section>

      <section aria-labelledby={`${settingsId}-appearance-label`}>
        <h3
          id={`${settingsId}-appearance-label`}
          className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          {t("settings.appearance", "Appearance")}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={!isDark}
            onClick={() => setTheme("light")}
            className={`${optionClassName} ${
              !isDark
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            }`}
          >
            <Sun className="h-4 w-4" aria-hidden="true" />
            {t("settings.theme.light", "Light")}
          </button>
          <button
            type="button"
            aria-pressed={isDark}
            onClick={() => setTheme("dark")}
            className={`${optionClassName} ${
              isDark
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            }`}
          >
            <Moon className="h-4 w-4" aria-hidden="true" />
            {t("settings.theme.dark", "Dark")}
          </button>
        </div>
      </section>

      <button
        type="button"
        onClick={onOpenResources}
        className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-border bg-accent/30 px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <FolderOpen className="h-4 w-4 text-emerald-500" aria-hidden="true" />
        <Trans i18nKey="resources.button" fallback="Resources" />
      </button>
    </div>
  );
}

export function AppSettings({ variant = "dropdown" }: AppSettingsProps) {
  const { t } = useTrans();
  const [isOpen, setIsOpen] = useState(false);
  const [isResourcesOpen, setIsResourcesOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (variant !== "dropdown" || !isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, variant]);

  const openResources = () => {
    setIsOpen(false);
    setIsResourcesOpen(true);
  };

  if (variant === "panel") {
    return (
      <>
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("settings.title", "Settings")}
          </h3>
          <SettingsControls onOpenResources={openResources} />
        </div>
        <DownloadModal
          isOpen={isResourcesOpen}
          onClose={() => setIsResourcesOpen(false)}
        />
      </>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        title={t("settings.title", "Settings")}
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background/80 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Settings2 className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">{t("settings.title", "Settings")}</span>
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={`${panelId}-title`}
          className="absolute right-0 top-full z-[80] mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-border bg-popover/95 p-4 text-popover-foreground shadow-xl backdrop-blur-xl"
        >
          <h2 id={`${panelId}-title`} className="mb-3 text-sm font-semibold">
            {t("settings.title", "Settings")}
          </h2>
          <SettingsControls onOpenResources={openResources} />
        </div>
      )}

      <DownloadModal
        isOpen={isResourcesOpen}
        onClose={() => setIsResourcesOpen(false)}
      />
    </div>
  );
}
