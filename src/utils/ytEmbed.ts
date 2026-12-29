import { useState, useEffect, useCallback } from 'react';

const YT_NOCOOKIE_KEY = 'balance_croatia_2027_yt_nocookie';

export function useYoutubeNoCookie(): [boolean, () => void] {
  const [noCookie, setNoCookie] = useState<boolean>(() => {
    try {
      return localStorage.getItem(YT_NOCOOKIE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onSync = () => {
      try {
        setNoCookie(localStorage.getItem(YT_NOCOOKIE_KEY) === '1');
      } catch {
        // ignore
      }
    };
    window.addEventListener('yt-nocookie-change', onSync);
    window.addEventListener('storage', onSync);
    return () => {
      window.removeEventListener('yt-nocookie-change', onSync);
      window.removeEventListener('storage', onSync);
    };
  }, []);

  const toggle = useCallback(() => {
    setNoCookie((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(YT_NOCOOKIE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event('yt-nocookie-change'));
      return next;
    });
  }, []);

  return [noCookie, toggle];
}

export function buildYoutubeEmbedUrl(
  ytId: string,
  startSec: number,
  autoplay: boolean,
  noCookie: boolean
): string {
  const host = noCookie ? 'www.youtube-nocookie.com' : 'www.youtube.com';
  return `https://${host}/embed/${ytId}?start=${startSec}&autoplay=${
    autoplay ? 1 : 0
  }&rel=0&playsinline=1`;
}
