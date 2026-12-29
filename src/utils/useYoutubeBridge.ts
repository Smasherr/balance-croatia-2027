import { useEffect, useRef, useState, useCallback, useMemo } from 'react';

let nextBridgeId = 1;

interface YoutubeBridgeResult {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  embedSrc: string;
  currentSec: number | null;
  isPlaying: boolean;
  onIframeLoad: () => void;
  seekTo: (sec: number) => void;
}

export function useYoutubeBridge(
  ytId: string | null | undefined,
  initialStartSec = 0,
  autoplay = false,
  onPositionChange?: (sec: number, isPlaying: boolean, explicitSeek: boolean) => void
): YoutubeBridgeResult {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const bridgeIdRef = useRef<number>(0);
  if (bridgeIdRef.current === 0) {
    bridgeIdRef.current = nextBridgeId++;
  }

  const onPositionChangeRef = useRef(onPositionChange);
  onPositionChangeRef.current = onPositionChange;

  const [bootConfig, setBootConfig] = useState<{
    ytId: string | null | undefined;
    start: number;
    autoplay: boolean;
  }>({
    ytId,
    start: initialStartSec,
    autoplay,
  });

  const [ready, setReady] = useState(false);
  const [currentSec, setCurrentSec] = useState<number | null>(
    initialStartSec > 0 ? initialStartSec : null
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const readyRef = useRef(false);
  const isPlayingRef = useRef(false);
  const playerStateRef = useRef(-1);
  const bootStartRef = useRef(initialStartSec);

  // Reset when video ID changes
  useEffect(() => {
    readyRef.current = false;
    isPlayingRef.current = false;
    playerStateRef.current = -1;
    bootStartRef.current = initialStartSec;
    setReady(false);
    setIsPlaying(false);
    setCurrentSec(initialStartSec > 0 ? initialStartSec : null);
    setBootConfig({
      ytId,
      start: initialStartSec,
      autoplay,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ytId]);

  const sendListening = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'listening',
          id: bridgeIdRef.current,
          channel: 'widget',
        }),
        '*'
      );
    } catch {
      // ignore
    }
  }, []);

  const onIframeLoad = useCallback(() => {
    readyRef.current = false;
    setReady(false);
    sendListening();
  }, [sendListening]);

  // Retry handshake gently until first delivery arrives
  useEffect(() => {
    if (!ytId || ready) return;
    const timer = window.setInterval(() => {
      if (!readyRef.current) {
        sendListening();
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [ytId, ready, sendListening]);

  // Listen for YouTube postMessage events from this specific iframe
  useEffect(() => {
    if (!ytId) return;

    const onMessage = (e: MessageEvent) => {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
      if (typeof e.data !== 'string') return;
      if (!e.data.startsWith('{')) return;

      try {
        const data = JSON.parse(e.data);
        if (
          data.event === 'initialDelivery' ||
          data.event === 'infoDelivery' ||
          data.event === 'onReady'
        ) {
          if (!readyRef.current) {
            readyRef.current = true;
            setReady(true);
          }
          const info = data.info;
          if (info) {
            let nextPlaying = isPlayingRef.current;
            if (typeof info.playerState === 'number') {
              // 1 = playing, 3 = buffering: buffering is not a pause, so an F5 while
              // loading or right after a seek must still auto-resume
              playerStateRef.current = info.playerState;
              nextPlaying = info.playerState === 1 || info.playerState === 3;
              if (nextPlaying !== isPlayingRef.current) {
                isPlayingRef.current = nextPlaying;
                setIsPlaying(nextPlaying);
              }
            }

            const st = playerStateRef.current;
            // -1 (unstarted) / 5 (cued) say nothing about whether the user paused
            const isUnstarted = st === -1 || st === 5;

            if (typeof info.currentTime === 'number' && isFinite(info.currentTime)) {
              const sec = Math.floor(info.currentTime);
              // Ignore cold-start 0s report while unstarted/cued if iframe booted with start >= 5
              const isBogusZero =
                sec < 2 &&
                bootStartRef.current >= 5 &&
                (isUnstarted || st === 3);

              if (!isBogusZero) {
                if (sec >= 2) {
                  bootStartRef.current = 0;
                }
                setCurrentSec((prev) => (prev === sec ? prev : sec));
                if (sec > 0 && !isUnstarted) {
                  onPositionChangeRef.current?.(sec, nextPlaying, false);
                }
              }
            } else if (typeof info.playerState === 'number' && !nextPlaying && !isUnstarted) {
              // Flush pause state even if currentTime wasn't in this packet
              setCurrentSec((prev) => {
                if (prev !== null && prev > 0) {
                  onPositionChangeRef.current?.(prev, false, false);
                }
                return prev;
              });
            }
          }
        }
      } catch {
        // ignore malformed messages
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [ytId]);

  const seekTo = useCallback((sec: number) => {
    const target = Math.max(0, Math.floor(sec));
    bootStartRef.current = target;
    setCurrentSec(target);
    onPositionChangeRef.current?.(target, true, true);

    const win = iframeRef.current?.contentWindow;
    if (win && readyRef.current) {
      try {
        win.postMessage(
          JSON.stringify({
            event: 'command',
            func: 'seekTo',
            args: [target, true],
            id: bridgeIdRef.current,
            channel: 'widget',
          }),
          '*'
        );
        win.postMessage(
          JSON.stringify({
            event: 'command',
            func: 'playVideo',
            args: [],
            id: bridgeIdRef.current,
            channel: 'widget',
          }),
          '*'
        );
        return;
      } catch {
        // fall through to URL reload fallback
      }
    }
    setBootConfig((prev) => ({
      ...prev,
      start: target,
      autoplay: true,
    }));
  }, []);

  const embedSrc = useMemo(() => {
    if (!ytId) return '';
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    const start = bootConfig.ytId === ytId ? bootConfig.start : initialStartSec;
    const ap = bootConfig.ytId === ytId ? bootConfig.autoplay : autoplay;
    return `https://www.youtube.com/embed/${ytId}?start=${start}&autoplay=${
      ap ? 1 : 0
    }&rel=0&playsinline=1&enablejsapi=1${origin}`;
  }, [ytId, bootConfig, initialStartSec, autoplay]);

  return {
    iframeRef,
    embedSrc,
    currentSec,
    isPlaying,
    onIframeLoad,
    seekTo,
  };
}
