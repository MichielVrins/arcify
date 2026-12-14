import { useEffect, useState } from 'react';
import { liveIconUrl } from '../../tabPresentation.js';
import { faviconUrl } from './chromeGateway';
import type { TabRowViewModel } from './types';

interface IconProps {
  row: Pick<TabRowViewModel, 'url' | 'tabId' | 'favIconUrl' | 'status'>;
  className?: string;
  alt?: string;
}

interface LoadedIcon {
  tabId: number;
  site: string;
  src: string;
}

function siteOf(url: string) {
  try {
    const { origin } = new URL(url);
    if (origin !== 'null') return origin;
  } catch { /* An incomplete address is only valid for this exact row. */ }
  return url;
}

export function Favicon({ row, className, alt = '' }: IconProps) {
  const { url, tabId, favIconUrl, status } = row;
  const site = siteOf(url);
  const [loaded, setLoaded] = useState<LoadedIcon>();
  const [cacheFailures, setCacheFailures] = useState(0);

  useEffect(() => {
    // Chrome may populate the cache after navigation has completed.
    setCacheFailures(0);
  }, [tabId, url, status]);

  useEffect(() => {
    if (tabId == null) {
      setLoaded(undefined);
      return;
    }
    // A site can temporarily clear favIconUrl during navigation or while
    // drawing an unread count. Swap only after the new image loads.
    if (!favIconUrl) return;
    const id = tabId;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let image: HTMLImageElement | undefined;
    function retry(attempt: number) {
      if (!cancelled && attempt < 2) {
        timer = setTimeout(() => void load(attempt + 1), attempt ? 5000 : 1000);
      }
    }
    async function load(attempt: number) {
      let src = liveIconUrl(favIconUrl);
      if (favIconUrl?.startsWith('blob:')) {
        // Only the owning document can read a page-scoped object URL.
        const response = await chrome.tabs.sendMessage(id, {
          action: 'readBlobFavicon', url: favIconUrl,
        }).catch(() => null);
        src = liveIconUrl(response?.icon);
        if (!src) return retry(attempt);
      }
      if (cancelled || !src) return;
      image = new Image();
      image.referrerPolicy = 'no-referrer';
      image.onload = () => {
        if (!cancelled) setLoaded({ tabId: id, site, src });
      };
      image.onerror = () => {
        if (/^https?:/i.test(src)) retry(attempt);
      };
      image.src = src;
    }
    void load(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (image) image.onload = image.onerror = null;
    };
  }, [tabId, site, favIconUrl, status]);

  const live = loaded?.tabId === tabId && loaded.site === site ? loaded.src : undefined;
  const src = live || (cacheFailures < 2
    ? faviconUrl(url, cacheFailures ? 16 : 32)
    : chrome.runtime.getURL('assets/default_icon.png'));
  return (
    <img
      className={className}
      width={16}
      height={16}
      referrerPolicy="no-referrer"
      draggable={false}
      alt={alt}
      src={src}
      onError={() => {
        if (live) setLoaded(undefined);
        else if (cacheFailures < 2) setCacheFailures(cacheFailures + 1);
      }}
    />
  );
}
