'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/translator';
import versionInfo from '../../public/version.json';

const DISMISSED_VERSION_KEY = 'lukas-dismissed-app-version';
const VERSION_CHECK_INTERVAL_MS = 5 * 60 * 1000;

function compareVersions(left: string, right: string): number | null {
  const parse = (value: string) => {
    const match = value.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/);
    return match ? match.slice(1, 4).map(Number) : null;
  };

  const leftParts = parse(left);
  const rightParts = parse(right);
  if (!leftParts || !rightParts) return null;

  for (let index = 0; index < 3; index += 1) {
    if (leftParts[index] !== rightParts[index]) return leftParts[index] > rightParts[index] ? 1 : -1;
  }
  return 0;
}

export function AppVersionUpdatePrompt() {
  const { t } = useTranslation();
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    let checkInFlight = false;

    const checkForUpdate = async () => {
      if (checkInFlight || document.visibilityState === 'hidden') return;
      checkInFlight = true;

      try {
        const response = await fetch(`/version.json?check=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (!response.ok) return;

        const remoteVersion = (await response.json())?.version;
        if (typeof remoteVersion !== 'string') return;

        const comparison = compareVersions(remoteVersion, versionInfo.version);
        if (!isMounted) return;
        if (comparison === null || comparison <= 0) {
          setAvailableVersion(null);
          setDismissedVersion(null);
          return;
        }

        setAvailableVersion(remoteVersion);
        try {
          setDismissedVersion(
            window.sessionStorage.getItem(DISMISSED_VERSION_KEY) === remoteVersion ? remoteVersion : null,
          );
        } catch {
          setDismissedVersion(null);
        }
      } catch {
        // Keep the current page usable if the version endpoint is temporarily unavailable.
      } finally {
        checkInFlight = false;
      }
    };

    const checkWhenVisible = () => {
      if (document.visibilityState === 'visible') void checkForUpdate();
    };

    void checkForUpdate();
    const intervalId = window.setInterval(checkForUpdate, VERSION_CHECK_INTERVAL_MS);
    window.addEventListener('focus', checkForUpdate);
    document.addEventListener('visibilitychange', checkWhenVisible);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkForUpdate);
      document.removeEventListener('visibilitychange', checkWhenVisible);
    };
  }, []);

  if (!availableVersion || dismissedVersion === availableVersion) return null;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISSED_VERSION_KEY, availableVersion);
    } catch {
      // Dismiss for this render even when browser storage is unavailable.
    }
    setDismissedVersion(availableVersion);
  };

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 z-[100] rounded-xl border border-border bg-card p-4 text-card-foreground shadow-2xl sm:left-auto sm:right-4 sm:w-96"
    >
      <div className="flex items-start gap-3">
        <span className="rounded-full bg-primary/10 p-2 text-primary" aria-hidden="true">
          <RefreshCw className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold">{t('update.available_title', 'Update available')}</h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">v{availableVersion}</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('update.available_message', 'A newer version is ready. Reload to get the latest changes.')}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Button size="sm" onClick={() => window.location.reload()}>
              {t('update.reload', 'Reload page')}
            </Button>
            <Button size="sm" variant="ghost" onClick={dismiss}>
              {t('update.later', 'Later')}
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
