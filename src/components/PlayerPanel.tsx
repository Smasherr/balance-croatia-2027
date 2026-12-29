import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Star,
  Heart,
  Check,
  X,
  ExternalLink,
  FastForward,
  Rewind,
  Volume2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Crown,
  Disc3,
  Flame,
} from 'lucide-react';
import { Artist, DiscoveryStatus, PlayerSource, TracklistsBundle } from '../types';
import { Lang, TDict, translateCountry } from '../i18n';
import rawTracklists from '../data/tracklists.json';
import { TracklistPanel } from './TracklistPanel';
import { useYoutubeBridge } from '../utils/useYoutubeBridge';
import {
  getSavedMediaPosition,
  saveMediaPosition,
  savePlayingState,
} from '../utils/sessionState';

const TRACKLISTS = rawTracklists as TracklistsBundle;

declare global {
  interface Window {
    SC?: {
      Widget: {
        (iframe: HTMLIFrameElement): SCWidget;
        Events: {
          READY: string;
          PLAY: string;
          PAUSE: string;
          FINISH: string;
          PLAY_PROGRESS: string;
          SEEK: string;
        };
      };
    };
  }
}

interface SCWidget {
  bind: (event: string, listener: (e?: { currentPosition?: number; relativePosition?: number }) => void) => void;
  unbind: (event: string) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seekTo: (ms: number) => void;
  getDuration: (cb: (ms: number) => void) => void;
  getPosition: (cb: (ms: number) => void) => void;
  isPaused: (cb: (paused: boolean) => void) => void;
}

interface PlayerPanelProps {
  artist: Artist | null;
  lang: Lang;
  t: TDict;
  status: DiscoveryStatus;
  friendName?: string;
  friendStatus?: DiscoveryStatus;
  note: string;
  autoplay: boolean;
  source: PlayerSource;
  onSourceChange: (src: PlayerSource) => void;
  onStatusChange: (artistId: string, status: DiscoveryStatus) => void;
  onNoteChange: (artistId: string, note: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onShuffleUnheard: () => void;
  onPlayingStateChange: (playing: boolean) => void;
  onCloseMobile?: () => void;
  isMobileModal?: boolean;
  scWidgetActionsRef?: React.MutableRefObject<{
    togglePlay: () => void;
    jumpForward: (minutes: number) => void;
  } | null>;
}

function formatMs(ms: number): string {
  if (!ms || ms < 0 || !isFinite(ms)) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  artist,
  lang,
  t,
  status,
  friendName,
  friendStatus,
  note,
  autoplay,
  source,
  onSourceChange,
  onStatusChange,
  onNoteChange,
  onPrev,
  onNext,
  onShuffleUnheard,
  onPlayingStateChange,
  onCloseMobile,
  isMobileModal = false,
  scWidgetActionsRef,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const widgetRef = useRef<SCWidget | null>(null);
  const pendingResumeMsRef = useRef<number>(0);
  const seekingGuardUntilRef = useRef<number>(0);
  const [scReady, setScReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(() =>
    artist && source === 'soundcloud' ? getSavedMediaPosition(`sc:${artist.id}`) * 1000 : 0
  );
  const [durationMs, setDurationMs] = useState(0);
  const [bioExpanded, setBioExpanded] = useState(false);

  const savedYtSec =
    source === 'youtube' && artist?.ytId
      ? getSavedMediaPosition(`yt:${artist.ytId}`) || artist.ytStart || 0
      : artist?.ytStart || 0;

  const ytBridge = useYoutubeBridge(
    source === 'youtube' ? artist?.ytId : null,
    savedYtSec,
    autoplay,
    (sec, playing, explicit) => {
      if (artist?.ytId) {
        saveMediaPosition(`yt:${artist.ytId}`, sec, playing, explicit);
      }
    }
  );

  useEffect(() => {
    if (source === 'youtube') {
      onPlayingStateChange(ytBridge.isPlaying);
    }
  }, [source, ytBridge.isPlaying, onPlayingStateChange]);

  // Reset per-artist states & hydrate saved SoundCloud position
  useEffect(() => {
    const savedScMs =
      artist && source === 'soundcloud' ? getSavedMediaPosition(`sc:${artist.id}`) * 1000 : 0;
    pendingResumeMsRef.current = savedScMs;
    seekingGuardUntilRef.current = 0;
    setScReady(false);
    setIsPlaying(false);
    setPositionMs(savedScMs);
    setDurationMs(0);
    setBioExpanded(false);
    widgetRef.current = null;
    onPlayingStateChange(false);
  }, [artist?.id, source, onPlayingStateChange]);

  const bindSoundCloudWidget = useCallback(() => {
    if (!iframeRef.current || !window.SC?.Widget || source !== 'soundcloud') return;
    const artistId = artist?.id;
    try {
      const widget = window.SC.Widget(iframeRef.current);
      widgetRef.current = widget;
      const Events = window.SC.Widget.Events;

      widget.bind(Events.READY, () => {
        setScReady(true);
        widget.getDuration((dur) => {
          if (dur > 0) setDurationMs(dur);
        });
        if (autoplay) {
          widget.play();
        }
      });

      widget.bind(Events.PLAY, () => {
        setIsPlaying(true);
        onPlayingStateChange(true);
        savePlayingState(true);
        widget.getDuration((dur) => {
          if (dur > 0) setDurationMs(dur);
        });
        if (pendingResumeMsRef.current > 0) {
          const targetMs = pendingResumeMsRef.current;
          pendingResumeMsRef.current = 0;
          seekingGuardUntilRef.current = Date.now() + 1800;
          widget.seekTo(targetMs);
          setPositionMs(targetMs);
        }
      });

      widget.bind(Events.PAUSE, () => {
        setIsPlaying(false);
        onPlayingStateChange(false);
        savePlayingState(false);
      });

      widget.bind(Events.FINISH, () => {
        setIsPlaying(false);
        onPlayingStateChange(false);
        savePlayingState(false);
      });

      widget.bind(Events.PLAY_PROGRESS, (e) => {
        if (e && typeof e.currentPosition === 'number') {
          if (pendingResumeMsRef.current > 0) return;
          if (Date.now() < seekingGuardUntilRef.current && e.currentPosition < 3000) return;
          setPositionMs(e.currentPosition);
          if (artistId) {
            saveMediaPosition(`sc:${artistId}`, Math.floor(e.currentPosition / 1000), true, false);
          }
        }
      });
    } catch {
      // Fallback: native iframe remains fully usable
    }
  }, [artist?.id, autoplay, onPlayingStateChange, source]);

  const handleTogglePlay = useCallback(() => {
    if (widgetRef.current && source === 'soundcloud') {
      widgetRef.current.toggle();
    }
  }, [source]);

  const handleSeekTo = useCallback(
    (ms: number) => {
      if (widgetRef.current && source === 'soundcloud') {
        const clamped =
          durationMs > 0 ? Math.min(Math.max(0, ms), durationMs - 2000) : Math.max(0, ms);
        if (!isPlaying && clamped > 0) {
          pendingResumeMsRef.current = clamped;
        } else {
          pendingResumeMsRef.current = 0;
        }
        seekingGuardUntilRef.current = clamped > 0 ? Date.now() + 1800 : 0;
        widgetRef.current.seekTo(clamped);
        widgetRef.current.play();
        setPositionMs(clamped);
        if (artist) {
          saveMediaPosition(`sc:${artist.id}`, Math.floor(clamped / 1000), true, true);
        }
      }
    },
    [artist, durationMs, isPlaying, source]
  );

  const handleSeekRelative = useCallback(
    (deltaMinutes: number) => {
      if (widgetRef.current && source === 'soundcloud') {
        if (pendingResumeMsRef.current > 0 && !isPlaying) {
          handleSeekTo(pendingResumeMsRef.current + deltaMinutes * 60 * 1000);
          return;
        }
        widgetRef.current.getPosition((pos) => {
          const base = pos > 0 ? pos : positionMs;
          handleSeekTo(base + deltaMinutes * 60 * 1000);
        });
      }
    },
    [handleSeekTo, isPlaying, positionMs, source]
  );

  // Register keyboard shortcut hooks
  useEffect(() => {
    if (!scWidgetActionsRef) return;
    scWidgetActionsRef.current = {
      togglePlay: handleTogglePlay,
      jumpForward: (mins: number) => handleSeekRelative(mins),
    };
    return () => {
      scWidgetActionsRef.current = null;
    };
  }, [scWidgetActionsRef, handleTogglePlay, handleSeekRelative]);

  if (!artist) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#242c38] bg-[#12171e]/95 p-8 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e57348]/15 text-[#e57348]">
          <Volume2 className="h-7 w-7" />
        </div>
        <h3 className="font-display text-2xl font-bold text-[#f4ede2]">
          {t.pickArtistTitle}
        </h3>
        <p className="mt-2 max-w-xs text-sm text-[#9aa3b1]">
          {t.pickArtistDesc}
        </p>
        <button
          type="button"
          onClick={onShuffleUnheard}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#e57348] px-4 py-2.5 text-sm font-bold text-[#0b0e12] shadow-lg shadow-[#e57348]/25 hover:bg-[#ee835a] transition-colors cursor-pointer"
        >
          <Shuffle className="h-4 w-4" />
          {t.btnDiscoverUnknown}
        </button>
      </div>
    );
  }

  const scIframeSrc = artist.scUrl
    ? `https://w.soundcloud.com/player/?url=${encodeURIComponent(
        artist.scUrl
      )}&color=%23e57348&auto_play=${autoplay ? 'true' : 'false'}&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false`
    : null;

  const ytIframeSrc = artist.ytId ? ytBridge.embedSrc : null;

  const progressPct = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;

  const jumpStops = [
    { label: '0:00', min: 0 },
    { label: `15${t.minShort}`, min: 15 },
    { label: `30${t.minShort}`, min: 30 },
    { label: `45${t.minShort}`, min: 45 },
  ];

  const availableSources: { key: PlayerSource; label: string; badge?: string }[] = [];
  if (artist.scUrl) {
    availableSources.push({
      key: 'soundcloud',
      label: 'SoundCloud',
      badge: artist.scIsCurated ? t.srcDjSet : t.srcStream,
    });
  }
  if (artist.ytId) {
    availableSources.push({ key: 'youtube', label: 'YouTube', badge: t.srcVideoSet });
  }
  if (artist.spEmbed) {
    availableSources.push({ key: 'spotify', label: 'Spotify', badge: t.srcTracks });
  }

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border border-[#262f3c] bg-[#12171e]/95 backdrop-blur-xl shadow-2xl ${
        isMobileModal ? 'max-h-[88vh] overflow-y-auto' : 'max-h-[calc(100vh-2rem)] overflow-y-auto'
      }`}
    >
      {/* Artist Header */}
      <div className="relative p-4 pb-3 border-b border-white/8">
        <div className="flex items-start gap-3.5">
          <img
            src={artist.photo}
            alt={artist.name}
            className="h-16 w-16 shrink-0 rounded-xl object-cover object-top border border-white/10 shadow-md"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4fb8a9]">
                {translateCountry(artist.country, lang)}
              </span>
              {artist.isHeadliner && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#f5c87a]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#f5c87a]">
                  <Crown className="h-2.5 w-2.5" /> {t.legendBadge}
                </span>
              )}
              {artist.hasBalanceMix && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#4fb8a9]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#6ad6c6]">
                  <Disc3 className="h-2.5 w-2.5" /> Balance
                </span>
              )}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-bold leading-tight text-[#f8f2e8] truncate">
              {artist.name}
            </h2>
            <div className="mt-1 flex flex-wrap gap-1">
              {artist.genres.map((g) => (
                <span
                  key={g}
                  className="rounded bg-[#1e2631] px-1.5 py-0.5 text-[10px] font-medium text-[#adb7c4]"
                >
                  {g}
                </span>
              ))}
            </div>
          </div>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-[#9aa3b1] hover:bg-white/10 hover:text-white"
              aria-label="Свернуть плеер"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Row: Prev / Shuffle Unheard / Next */}
        <div className="mt-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrev}
            title={t.prevArtist}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#2a3342] bg-[#181f28] px-3 py-2 text-xs font-semibold text-[#d3dbe6] hover:bg-[#222b38] transition-colors cursor-pointer"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onShuffleUnheard}
            title={`${t.randomUnknownBtn} (R)`}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#e57348] to-[#d9613a] px-3 py-2 text-xs font-bold text-[#0b0e12] shadow-md shadow-[#e57348]/20 hover:brightness-110 transition-all cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5" />
            {t.randomUnknownBtn}
          </button>

          <button
            type="button"
            onClick={onNext}
            title={t.nextArtist}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#2a3342] bg-[#181f28] px-3 py-2 text-xs font-semibold text-[#d3dbe6] hover:bg-[#222b38] transition-colors cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Source Tabs */}
      {availableSources.length > 1 && (
        <div className="flex items-center gap-1 px-4 pt-3">
          {availableSources.map((tab) => {
            const active = source === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSourceChange(tab.key)}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#222b38] text-[#f4ede2] border border-[#3a475c] shadow-sm'
                    : 'bg-transparent text-[#8590a0] hover:bg-[#19202a] hover:text-[#cbd3de] border border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="text-[10px] opacity-70 font-normal hidden sm:inline">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Embedded Player Area */}
      <div className="p-4 pt-3">
        {source === 'soundcloud' && scIframeSrc && (
          <div className="space-y-2.5">
            {artist.scTitle && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-[#d5cdc0]" title={artist.scTitle}>
                  {artist.scTitle}
                </span>
                {artist.scTrackUrl && (
                  <a
                    href={artist.scTrackUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-[#e57348] hover:underline inline-flex items-center gap-0.5 text-[11px]"
                  >
                    SC <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
            )}

            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0d1116]">
              <iframe
                key={`sc-${artist.id}`}
                ref={iframeRef}
                onLoad={bindSoundCloudWidget}
                title={`${artist.name} SoundCloud Player`}
                width="100%"
                height={artist.scIsCurated ? 148 : 260}
                scrolling="no"
                frameBorder="no"
                allow="autoplay"
                src={scIframeSrc}
              />
            </div>

            {/* DJ-Set Fast Scrubbing Controls */}
            <div className="rounded-xl border border-[#242d3a] bg-[#161c25] p-2.5 space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={!scReady}
                  title="Play / Pause (Пробел)"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e57348] text-[#0b0e12] disabled:opacity-40 hover:bg-[#ef855d] transition-colors cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 fill-current translate-x-0.5" />
                  )}
                </button>

                {/* Interactive progress bar */}
                <div className="flex-1 min-w-0">
                  <div
                    onClick={(e) => {
                      if (!durationMs) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      handleSeekTo(ratio * durationMs);
                    }}
                    className="h-2 w-full cursor-pointer overflow-hidden rounded-full bg-[#26303f]"
                    title="Кликни для перемотки"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#e57348] to-[#f4a46b] transition-[width] duration-150"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] font-mono text-[#8893a3]">
                    <span>{formatMs(positionMs)}</span>
                    <span>{durationMs > 0 ? formatMs(durationMs) : t.loadingTiming}</span>
                  </div>
                </div>
              </div>

              {/* Quick Jump Buttons for Long DJ Sets */}
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[10px] text-[#7c8797] mr-1">{t.seekSet}</span>
                <button
                  type="button"
                  disabled={!scReady}
                  onClick={() => handleSeekRelative(-1)}
                  className="inline-flex items-center gap-0.5 rounded-md bg-[#202834] px-2 py-1 text-[11px] font-semibold text-[#c5cdd8] hover:bg-[#2c3647] disabled:opacity-40 cursor-pointer"
                >
                  <Rewind className="h-3 w-3" /> -1{t.minShort}
                </button>
                <button
                  type="button"
                  disabled={!scReady}
                  onClick={() => handleSeekRelative(5)}
                  className="inline-flex items-center gap-0.5 rounded-md bg-[#202834] px-2 py-1 text-[11px] font-semibold text-[#ff9c6e] hover:bg-[#2c3647] disabled:opacity-40 cursor-pointer"
                >
                  +5{t.minShort} <FastForward className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={!scReady}
                  onClick={() => handleSeekRelative(10)}
                  title={`${t.scJump10} (J)`}
                  className="inline-flex items-center gap-0.5 rounded-md bg-[#202834] px-2 py-1 text-[11px] font-semibold text-[#ff9c6e] hover:bg-[#2c3647] disabled:opacity-40 cursor-pointer"
                >
                  +10{t.minShort}
                </button>
                <div className="ml-auto flex items-center gap-1">
                  {jumpStops.map((st) => (
                    <button
                      key={st.min}
                      type="button"
                      disabled={!scReady || (durationMs > 0 && st.min * 60 * 1000 >= durationMs)}
                      onClick={() => handleSeekTo(st.min * 60 * 1000)}
                      className="rounded-md bg-[#1c232e] px-1.5 py-1 text-[10px] font-mono text-[#9ba6b5] hover:bg-[#2c3647] hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {source === 'youtube' && ytIframeSrc && (
          <div className="space-y-2.5">
            {artist.ytTitle && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-[#d5cdc0]" title={artist.ytTitle}>
                  {artist.ytTitle}
                </span>
                <a
                  href={`https://www.youtube.com/watch?v=${artist.ytId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-[#ef6a6a] hover:underline inline-flex items-center gap-0.5 text-[11px]"
                >
                  YT <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            )}
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
              <iframe
                key={`yt-${artist.id}`}
                ref={ytBridge.iframeRef}
                onLoad={ytBridge.onIframeLoad}
                title={`${artist.name} YouTube Set`}
                className="h-full w-full"
                src={ytIframeSrc}
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-[#7c8797]">{t.ytJumpFrom}</span>
              {[0, 15, 30, 45].map((m, idx, arr) => {
                const nextM = arr[idx + 1] ?? Infinity;
                const cur = ytBridge.currentSec;
                const isSegActive =
                  cur !== null &&
                  (ytBridge.isPlaying || cur > 0) &&
                  cur >= m * 60 &&
                  cur < nextM * 60;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => ytBridge.seekTo(m * 60)}
                    className={`rounded-md px-2 py-1 text-[11px] font-mono transition-colors cursor-pointer ${
                      isSegActive
                        ? 'bg-[#e57348] text-[#0b0e12] font-bold'
                        : 'bg-[#1c232e] text-[#a5b0bf] hover:bg-[#2a3444]'
                    }`}
                  >
                    {m}:00
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {source === 'spotify' && artist.spEmbed && (
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0d1116]">
            <iframe
              key={`sp-${artist.id}`}
              title={`${artist.name} Spotify`}
              src={artist.spEmbed}
              width="100%"
              height="352"
              frameBorder="0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          </div>
        )}

        {/* Tracklist Panel for SoundCloud / YouTube sets */}
        {(source === 'soundcloud' || source === 'youtube') && (() => {
          const scTl = TRACKLISTS.soundcloud[artist.id];
          const ytTl = artist.ytId ? TRACKLISTS.youtube[artist.ytId] : undefined;
          const activeTl = source === 'soundcloud' ? scTl : ytTl;
          const otherHint =
            !activeTl && source === 'soundcloud' && ytTl && artist.ytId
              ? {
                  label: 'YouTube',
                  count: ytTl.tracks.length,
                  onSwitch: () => onSourceChange('youtube'),
                }
              : !activeTl && source === 'youtube' && scTl && artist.scUrl
              ? {
                  label: 'SoundCloud',
                  count: scTl.tracks.length,
                  onSwitch: () => onSourceChange('soundcloud'),
                }
              : null;

          const liveActiveSec =
            source === 'soundcloud'
              ? isPlaying || positionMs > 0
                ? Math.floor(positionMs / 1000)
                : null
              : ytBridge.isPlaying || (ytBridge.currentSec !== null && ytBridge.currentSec > 0)
              ? ytBridge.currentSec ?? 0
              : null;

          return (
            <div className="mt-2.5">
              <TracklistPanel
                tracklist={activeTl}
                searchQuery={
                  source === 'youtube'
                    ? artist.ytTitle || `${artist.name} Balance Croatia`
                    : artist.scTitle || artist.name
                }
                t={t}
                defaultOpen={false}
                activeSec={liveActiveSec}
                isPlaying={source === 'soundcloud' ? isPlaying : ytBridge.isPlaying}
                onSeekSeconds={
                  source === 'youtube'
                    ? (sec) => ytBridge.seekTo(sec)
                    : source === 'soundcloud' && scReady
                    ? (sec) => handleSeekTo(sec * 1000)
                    : undefined
                }
                otherSourceHint={otherHint}
              />
            </div>
          );
        })()}
      </div>

      {/* Verdict / Status Selector */}
      <div className="px-4 pb-3">
        {friendName && friendStatus && friendStatus !== 'unheard' && (
          <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-[#f5c87a]/30 bg-[#f5c87a]/10 px-3 py-2 text-xs">
            {(status === 'must_see' || status === 'maybe') &&
            (friendStatus === 'must_see' || friendStatus === 'maybe') ? (
              <>
                <Flame className="h-4 w-4 shrink-0 text-[#ff9c6e]" />
                <span className="font-semibold text-[#ffe0cc]">
                  {t.playerMatchBanner(friendName)}
                </span>
              </>
            ) : (
              <>
                <Star className="h-3.5 w-3.5 shrink-0 text-[#f5c87a]" />
                <span className="text-[#e7decb]">
                  {t.playerFriendRated(
                    friendName,
                    friendStatus === 'must_see'
                      ? `${t.statusMustSee} ★`
                      : friendStatus === 'maybe'
                      ? t.statusMaybe
                      : friendStatus === 'known'
                      ? t.statusKnown
                      : t.statusSkip
                  )}
                </span>
              </>
            )}
          </div>
        )}
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8c96a6]">
            {t.yourVerdict}
          </span>
          {status !== 'unheard' && (
            <button
              type="button"
              onClick={() => onStatusChange(artist.id, 'unheard')}
              className="inline-flex items-center gap-1 text-[11px] text-[#8c96a6] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-2.5 w-2.5" /> {t.resetVerdict}
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onStatusChange(artist.id, status === 'must_see' ? 'unheard' : 'must_see')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
              status === 'must_see'
                ? 'border-[#e57348] bg-[#e57348] text-[#0b0e12] shadow-md shadow-[#e57348]/25'
                : 'border-[#293240] bg-[#181f29] text-[#d5dde8] hover:border-[#e57348]/60 hover:text-[#ff9c6e]'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${status === 'must_see' ? 'fill-current' : ''}`} />
            {t.statusMustSee} (1)
          </button>

          <button
            type="button"
            onClick={() => onStatusChange(artist.id, status === 'maybe' ? 'unheard' : 'maybe')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
              status === 'maybe'
                ? 'border-[#4fb8a9] bg-[#4fb8a9] text-[#0b0e12]'
                : 'border-[#293240] bg-[#181f29] text-[#d5dde8] hover:border-[#4fb8a9]/60 hover:text-[#6ad6c6]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${status === 'maybe' ? 'fill-current' : ''}`} />
            {t.statusMaybe} (2)
          </button>

          <button
            type="button"
            onClick={() => onStatusChange(artist.id, status === 'known' ? 'unheard' : 'known')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
              status === 'known'
                ? 'border-[#4f87e8] bg-[#4f87e8] text-[#0b0e12]'
                : 'border-[#293240] bg-[#181f29] text-[#d5dde8] hover:border-[#4f87e8]/60 hover:text-[#8db9ff]'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            {t.statusKnown} (3)
          </button>

          <button
            type="button"
            onClick={() => onStatusChange(artist.id, status === 'skip' ? 'unheard' : 'skip')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
              status === 'skip'
                ? 'border-[#4a505c] bg-[#3a404a] text-[#f4ede2]'
                : 'border-[#293240] bg-[#181f29] text-[#9aa3b1] hover:border-[#4a505c] hover:text-[#e2e7ef]'
            }`}
          >
            <X className="h-3.5 w-3.5" />
            {t.statusSkip} (4)
          </button>
        </div>
      </div>

      {/* Personal Note */}
      <div className="px-4 pb-3">
        <textarea
          value={note}
          onChange={(e) => onNoteChange(artist.id, e.target.value)}
          placeholder={t.notePlaceholder}
          rows={2}
          className="w-full resize-none rounded-xl border border-[#242d3b] bg-[#0e1319] px-3 py-2 text-xs text-[#ece5da] placeholder:text-[#5f6978] focus:border-[#e57348]/60 focus:outline-none"
        />
      </div>

      {/* Bio & Labels */}
      <div className="px-4 pb-4 border-t border-white/6 pt-3 space-y-2.5">
        {artist.labels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] uppercase tracking-wider text-[#727d8e] mr-1">
              {t.labelsTitle}
            </span>
            {artist.labels.map((lb) => (
              <span
                key={lb}
                className="rounded-md border border-white/8 bg-[#181f28] px-1.5 py-0.5 text-[10px] font-medium text-[#c5cedb]"
              >
                {lb}
              </span>
            ))}
          </div>
        )}

        {artist.tagline && (
          <p className="text-xs font-semibold leading-relaxed text-[#e6dfd3]">
            {artist.tagline}
          </p>
        )}

        {artist.bio && (
          <div>
            <p
              className={`text-xs leading-relaxed text-[#9ca5b4] whitespace-pre-line ${
                bioExpanded ? '' : 'line-clamp-4'
              }`}
            >
              {artist.bio}
            </p>
            {artist.bio.length > 260 && (
              <button
                type="button"
                onClick={() => setBioExpanded((v) => !v)}
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#4fb8a9] hover:underline cursor-pointer"
              >
                {bioExpanded ? (
                  <>
                    {t.showLess} <ChevronUp className="h-3 w-3" />
                  </>
                ) : (
                  <>
                    {t.readMore} <ChevronDown className="h-3 w-3" />
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* External Links */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {artist.links.soundcloud && (
            <a
              href={artist.links.soundcloud}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1c232e] px-2.5 py-1 text-[11px] font-medium text-[#ff9c6e] hover:bg-[#283242]"
            >
              SoundCloud <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
          {artist.links.spotify && (
            <a
              href={artist.links.spotify}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1c232e] px-2.5 py-1 text-[11px] font-medium text-[#5ed996] hover:bg-[#283242]"
            >
              Spotify <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
          {artist.links.instagram && (
            <a
              href={artist.links.instagram}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1c232e] px-2.5 py-1 text-[11px] font-medium text-[#d6a3e8] hover:bg-[#283242]"
            >
              Instagram <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
          {artist.links.appleMusic && (
            <a
              href={artist.links.appleMusic}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1c232e] px-2.5 py-1 text-[11px] font-medium text-[#f08aa4] hover:bg-[#283242]"
            >
              Apple Music <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
          <a
            href={artist.officialUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-[#1c232e] px-2.5 py-1 text-[11px] font-medium text-[#b8c2d0] hover:bg-[#283242]"
          >
            Balance.com <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
