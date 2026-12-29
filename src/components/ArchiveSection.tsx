import React, { useMemo, useState, useCallback, useEffect } from 'react';
import {
  Play,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  ExternalLink,
  Clock,
  Star,
  Heart,
  Check,
  X,
  Sparkles,
  Radio,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Headphones,
  ListMusic,
  Download,
} from 'lucide-react';
import { ArchiveSet, DiscoveryStatus, TracklistsBundle } from '../types';
import { TDict } from '../i18n';
import rawTracklists from '../data/tracklists.json';
import { TracklistPanel } from './TracklistPanel';
import { useYoutubeBridge } from '../utils/useYoutubeBridge';
import {
  getSavedMediaPosition,
  loadSessionState,
  saveArchiveSession,
  saveMediaPosition,
  shouldAutoResumeOnReload,
} from '../utils/sessionState';

const TRACKLISTS = rawTracklists as TracklistsBundle;

interface ArchiveSectionProps {
  sets: ArchiveSet[];
  t: TDict;
  statuses: Record<string, DiscoveryStatus>;
  isDesktop: boolean;
  onStatusChange: (artistId: string, status: DiscoveryStatus) => void;
  onOpenInLineup: (artistId: string) => void;
}

type YearFilter = 'all' | 2026 | 2025;

export const ArchiveSection: React.FC<ArchiveSectionProps> = ({
  sets,
  t,
  statuses,
  isDesktop,
  onStatusChange,
  onOpenInLineup,
}) => {
  const [yearFilter, setYearFilter] = useState<YearFilter>(
    () => loadSessionState().archive.yearFilter
  );
  const [only2027, setOnly2027] = useState<boolean>(
    () => loadSessionState().archive.only2027
  );
  const [onlyTracklist, setOnlyTracklist] = useState<boolean>(
    () => loadSessionState().archive.onlyTracklist
  );
  const [search, setSearch] = useState<string>(() => loadSessionState().archive.search);
  const [selectedSetId, setSelectedSetId] = useState<string>(() => {
    const savedId = loadSessionState().archive.selectedSetId;
    if (savedId && sets.some((s) => s.id === savedId)) return savedId;
    return sets[0]?.id ?? '';
  });
  const [autoplay, setAutoplay] = useState<boolean>(
    () => loadSessionState().activeTab === 'archive' && shouldAutoResumeOnReload()
  );
  const [showScPlaylist, setShowScPlaylist] = useState<boolean>(
    () => loadSessionState().archive.showScPlaylist
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    saveArchiveSession({
      selectedSetId,
      yearFilter,
      only2027,
      onlyTracklist,
      search,
      showScPlaylist,
    });
  }, [selectedSetId, yearFilter, only2027, onlyTracklist, search, showScPlaylist]);

  const count2026 = useMemo(() => sets.filter((s) => s.year === 2026).length, [sets]);
  const count2025 = useMemo(() => sets.filter((s) => s.year === 2025).length, [sets]);
  const countIn2027 = useMemo(() => sets.filter((s) => s.in2027).length, [sets]);
  const countWithTracklist = useMemo(
    () => sets.filter((s) => Boolean(TRACKLISTS.youtube[s.ytId])).length,
    [sets]
  );

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sets.filter((s) => {
      if (yearFilter !== 'all' && s.year !== yearFilter) return false;
      if (only2027 && !s.in2027) return false;
      if (onlyTracklist && !TRACKLISTS.youtube[s.ytId]) return false;
      if (q) {
        const tlText = (TRACKLISTS.youtube[s.ytId]?.tracks || [])
          .map((tr) => tr.track)
          .join(' ');
        const hay = `${s.artistName} ${s.title} ${s.year} ${s.channel || ''} ${tlText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sets, yearFilter, only2027, onlyTracklist, search]);

  const activeSet = useMemo(
    () => sets.find((s) => s.id === selectedSetId) ?? filteredSets[0] ?? null,
    [sets, selectedSetId, filteredSets]
  );

  const savedYtSec = activeSet ? getSavedMediaPosition(`yt:${activeSet.ytId}`) : 0;

  const ytBridge = useYoutubeBridge(
    activeSet?.ytId,
    savedYtSec,
    autoplay,
    (sec, playing, explicit) => {
      if (activeSet) {
        saveMediaPosition(`yt:${activeSet.ytId}`, sec, playing, explicit);
      }
    }
  );

  const selectSet = useCallback(
    (item: ArchiveSet, openMobile = false) => {
      setSelectedSetId(item.id);
      setAutoplay(true);
      if (openMobile && !isDesktop) {
        setMobileSheetOpen(true);
      }
    },
    [isDesktop]
  );

  const handlePrev = useCallback(() => {
    const pool = filteredSets.length > 0 ? filteredSets : sets;
    const idx = pool.findIndex((s) => s.id === activeSet?.id);
    const nextIdx = idx <= 0 ? pool.length - 1 : idx - 1;
    if (pool[nextIdx]) selectSet(pool[nextIdx]);
  }, [filteredSets, sets, activeSet, selectSet]);

  const handleNext = useCallback(() => {
    const pool = filteredSets.length > 0 ? filteredSets : sets;
    const idx = pool.findIndex((s) => s.id === activeSet?.id);
    const nextIdx = idx < 0 || idx >= pool.length - 1 ? 0 : idx + 1;
    if (pool[nextIdx]) selectSet(pool[nextIdx]);
  }, [filteredSets, sets, activeSet, selectSet]);

  const handleRandom = useCallback(() => {
    const pool = (filteredSets.length > 1 ? filteredSets : sets).filter(
      (s) => s.id !== activeSet?.id
    );
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    selectSet(pick, true);
  }, [filteredSets, sets, activeSet, selectSet]);

  const handleDownloadAllRawTracklists = useCallback(() => {
    const lines: string[] = [
      'BALANCE CROATIA 2025 & 2026 — RAW LIVE SET TRACKLISTS',
      'https://smasherr.github.io/balance-croatia-2027/',
      '========================================================================',
      '',
    ];
    sets.forEach((s) => {
      const tl = TRACKLISTS.youtube[s.ytId];
      if (!tl || tl.tracks.length === 0) return;
      lines.push(`${s.artistName} — Live from Balance Croatia ${s.year} (${s.duration})`);
      lines.push(`YouTube: https://www.youtube.com/watch?v=${s.ytId}`);
      tl.tracks.forEach((tr, idx) => {
        lines.push(
          tr.timeLabel
            ? `  ${tr.timeLabel}  ${tr.track}`
            : `  ${String(idx + 1).padStart(2, '0')}. ${tr.track}`
        );
      });
      lines.push('');
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'balance-croatia-live-sets-tracklists.txt';
    a.click();
    URL.revokeObjectURL(url);
  }, [sets]);

  const parseDurationMins = (dur: string): number => {
    const parts = dur.split(':').map(Number);
    if (parts.length === 3) return parts[0] * 60 + parts[1];
    if (parts.length === 2) return parts[0];
    return 120;
  };

  const renderPlayerContent = (isModal = false) => {
    if (!activeSet) return null;
    const totalMins = parseDurationMins(activeSet.duration);
    const jumpMins = [0, 15, 30, 45, 60, 90].filter((m) => m === 0 || m < totalMins - 5);
    const primary2027 = activeSet.matched2027[0];
    const primaryStatus: DiscoveryStatus = primary2027
      ? statuses[primary2027.id] || 'unheard'
      : 'unheard';

    return (
      <div
        className={`flex flex-col overflow-hidden rounded-2xl border border-[#262f3c] bg-[#12171e]/95 backdrop-blur-xl shadow-2xl ${
          isModal ? 'max-h-[88vh] overflow-y-auto' : 'max-h-[calc(100vh-2rem)] overflow-y-auto'
        }`}
      >
        {/* Header */}
        <div className="p-4 pb-3 border-b border-white/8">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    activeSet.year === 2026
                      ? 'bg-[#e57348]/20 text-[#ff9c6e] border border-[#e57348]/40'
                      : 'bg-[#4fb8a9]/20 text-[#6ad6c6] border border-[#4fb8a9]/40'
                  }`}
                >
                  Balance Croatia {activeSet.year}
                </span>
                {activeSet.duration && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#9ca6b5]">
                    <Clock className="h-3 w-3" /> {activeSet.duration}
                  </span>
                )}
                {activeSet.in2027 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#f5c87a]/15 border border-[#f5c87a]/35 px-2 py-0.5 text-[10px] font-semibold text-[#f5c87a]">
                    <Sparkles className="h-2.5 w-2.5" /> {t.archIn2027Badge}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight text-[#f8f2e8]">
                {activeSet.artistName}
              </h2>
              <p className="mt-0.5 text-xs text-[#8f99a8] line-clamp-1">{activeSet.title}</p>
            </div>

            {isModal && (
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="rounded-lg p-1.5 text-[#9aa3b1] hover:bg-white/10 hover:text-white"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Nav Controls */}
          <div className="mt-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              title="Предыдущий сет"
              className="inline-flex items-center justify-center rounded-xl border border-[#2a3342] bg-[#181f28] px-3 py-2 text-xs font-semibold text-[#d3dbe6] hover:bg-[#222b38] cursor-pointer"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRandom}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#e57348] to-[#d9613a] px-3 py-2 text-xs font-bold text-[#0b0e12] shadow-md shadow-[#e57348]/20 hover:brightness-110 cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              {t.archRandomFull}
            </button>
            <button
              type="button"
              onClick={handleNext}
              title="Следующий сет"
              className="inline-flex items-center justify-center rounded-xl border border-[#2a3342] bg-[#181f28] px-3 py-2 text-xs font-semibold text-[#d3dbe6] hover:bg-[#222b38] cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Video Embed */}
        <div className="p-4 pt-3 space-y-2.5">
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
            <iframe
              key={`arch-${activeSet.ytId}`}
              ref={ytBridge.iframeRef}
              onLoad={ytBridge.onIframeLoad}
              title={activeSet.title}
              className="h-full w-full"
              src={ytBridge.embedSrc}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>

          {/* Timestamp Jump Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7c8797] mr-1">
              {t.archJumpTo}
            </span>
            {jumpMins.map((m, idx) => {
              const nextM = jumpMins[idx + 1] ?? Infinity;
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
                  onClick={() => {
                    setAutoplay(true);
                    ytBridge.seekTo(m * 60);
                  }}
                  className={`rounded-md px-2 py-1 text-[11px] font-mono transition-colors cursor-pointer ${
                    isSegActive
                      ? 'bg-[#e57348] text-[#0b0e12] font-bold'
                      : 'bg-[#1c232e] text-[#a5b0bf] hover:bg-[#2a3444] hover:text-white'
                  }`}
                >
                  {m === 0 ? '0:00' : `${m}${t.minShort}`}
                </button>
              );
            })}

            <a
              href={`https://www.youtube.com/watch?v=${activeSet.ytId}`}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[#ef6a6a] hover:underline"
            >
              YouTube <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {/* Tracklist Panel (with live playback sync + clickable timestamps + raw copy) */}
          <TracklistPanel
            tracklist={TRACKLISTS.youtube[activeSet.ytId]}
            searchQuery={`${activeSet.artistName} Balance Croatia ${activeSet.year}`}
            t={t}
            defaultOpen={Boolean(TRACKLISTS.youtube[activeSet.ytId])}
            activeSec={
              ytBridge.isPlaying || (ytBridge.currentSec !== null && ytBridge.currentSec > 0)
                ? ytBridge.currentSec ?? 0
                : null
            }
            isPlaying={ytBridge.isPlaying}
            onSeekSeconds={(sec) => {
              setAutoplay(true);
              ytBridge.seekTo(sec);
            }}
          />
        </div>

        {/* Cross-link to 2027 Lineup & Status Rating */}
        {activeSet.matched2027.length > 0 && (
          <div className="px-4 pb-4 border-t border-white/6 pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#f5c87a]">
                {t.archPlays2027Title}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeSet.matched2027.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpenInLineup(m.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1d2531] px-2.5 py-1 text-[11px] font-semibold text-[#6ad6c6] hover:bg-[#273242] cursor-pointer"
                  >
                    {t.archOpenInLineup(m.name)} <ArrowUpRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </div>

            {primary2027 && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onStatusChange(
                      primary2027.id,
                      primaryStatus === 'must_see' ? 'unheard' : 'must_see'
                    )
                  }
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
                    primaryStatus === 'must_see'
                      ? 'border-[#e57348] bg-[#e57348] text-[#0b0e12]'
                      : 'border-[#293240] bg-[#181f29] text-[#d5dde8] hover:border-[#e57348]/60 hover:text-[#ff9c6e]'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${primaryStatus === 'must_see' ? 'fill-current' : ''}`} />
                  {t.statusMustSee} 2027
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStatusChange(primary2027.id, primaryStatus === 'maybe' ? 'unheard' : 'maybe')
                  }
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
                    primaryStatus === 'maybe'
                      ? 'border-[#4fb8a9] bg-[#4fb8a9] text-[#0b0e12]'
                      : 'border-[#293240] bg-[#181f29] text-[#d5dde8] hover:border-[#4fb8a9]/60 hover:text-[#6ad6c6]'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${primaryStatus === 'maybe' ? 'fill-current' : ''}`} />
                  {t.statusMaybe}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStatusChange(primary2027.id, primaryStatus === 'known' ? 'unheard' : 'known')
                  }
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
                    primaryStatus === 'known'
                      ? 'border-[#4f87e8] bg-[#4f87e8] text-[#0b0e12]'
                      : 'border-[#293240] bg-[#181f29] text-[#d5dde8] hover:border-[#4f87e8]/60 hover:text-[#8db9ff]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  {t.statusKnown}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStatusChange(primary2027.id, primaryStatus === 'skip' ? 'unheard' : 'skip')
                  }
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
                    primaryStatus === 'skip'
                      ? 'border-[#4a505c] bg-[#3a404a] text-[#f4ede2]'
                      : 'border-[#293240] bg-[#181f29] text-[#9aa3b1] hover:border-[#4a505c]'
                  }`}
                >
                  <X className="h-3.5 w-3.5" />
                  {t.statusSkip}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_470px] lg:gap-6 items-start">
      {/* LEFT: Controls + Official SoundCloud Audio Playlist + Live Sets Grid */}
      <div className="min-w-0">
        {/* Controls Row */}
        <div className="space-y-3 mb-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c8797]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.archSearchPlaceholder}
                className="w-full rounded-xl border border-[#252f3d] bg-[#12171f] py-2.5 pl-10 pr-9 text-sm text-[#f4ede2] placeholder:text-[#697485] focus:border-[#e57348]/70 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7c8797] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleRandom}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e57348]/45 bg-[#e57348]/15 px-3.5 py-2.5 text-xs font-bold text-[#ff9c6e] hover:bg-[#e57348]/25 transition-colors cursor-pointer shrink-0"
            >
              <Shuffle className="h-3.5 w-3.5" />
              {t.archRandomBtn}
            </button>
          </div>

          {/* Year tabs + 2027 filter + SoundCloud audio playlist toggle */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: t.archAllSets, count: sets.length },
                { key: 2026, label: 'Balance 2026', count: count2026 },
                { key: 2025, label: 'Balance 2025', count: count2025 },
              ] as { key: YearFilter; label: string; count: number }[]
            ).map((tab) => {
              const active = yearFilter === tab.key;
              return (
                <button
                  key={String(tab.key)}
                  type="button"
                  onClick={() => setYearFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#f4ede2] text-[#0b0e12] shadow-sm'
                      : 'border border-[#242d3b] bg-[#12171f] text-[#aeb7c4] hover:border-[#394558] hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-[#0b0e12]/15 text-[#0b0e12]' : 'bg-[#1c2430] text-[#8d97a6]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setOnly2027((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                only2027
                  ? 'bg-[#f5c87a] text-[#0b0e12] shadow-sm'
                  : 'border border-[#f5c87a]/35 bg-[#f5c87a]/10 text-[#f5c87a] hover:bg-[#f5c87a]/20'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t.archOnly2027(countIn2027)}
            </button>

            <button
              type="button"
              onClick={() => setOnlyTracklist((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                onlyTracklist
                  ? 'bg-[#4fb8a9] text-[#0b0e12] shadow-sm'
                  : 'border border-[#4fb8a9]/35 bg-[#4fb8a9]/10 text-[#6ad6c6] hover:bg-[#4fb8a9]/20'
              }`}
            >
              <ListMusic className="h-3.5 w-3.5" />
              {t.archOnlyTracklist(countWithTracklist)}
            </button>

            <button
              type="button"
              onClick={() => setShowScPlaylist((v) => !v)}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                showScPlaylist
                  ? 'border-[#e57348] bg-[#e57348]/20 text-[#ff9c6e]'
                  : 'border-[#252f3d] bg-[#12171f] text-[#cbd3de] hover:bg-[#1a222d]'
              }`}
            >
              <Headphones className="h-3.5 w-3.5 text-[#e57348]" />
              {t.archScPlaylistBtn}
            </button>
          </div>

          {/* Collapsible Official SoundCloud 2026 Audio Playlist */}
          {showScPlaylist && (
            <div className="rounded-2xl border border-[#e57348]/35 bg-[#12171f] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#f4ede2]">
                  <Radio className="h-4 w-4 text-[#e57348]" />
                  {t.archScPlaylistTitle}
                </div>
                <button
                  type="button"
                  onClick={() => setShowScPlaylist(false)}
                  className="text-[#8e97a6] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="overflow-hidden rounded-xl border border-white/10">
                <iframe
                  title="Live Sets from Balance Croatia 2026 SoundCloud Playlist"
                  width="100%"
                  height="380"
                  scrolling="no"
                  frameBorder="no"
                  allow="autoplay"
                  src="https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/playlists/2291341557&color=%23e57348&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false"
                />
              </div>
            </div>
          )}
        </div>

        {/* Counter */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8893a3]">
          <span>{t.archShowing(filteredSets.length, sets.length)}</span>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-[11px] text-[#6d7888]">
              {t.archStagesHint}
            </span>
            <button
              type="button"
              onClick={handleDownloadAllRawTracklists}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6ad6c6] hover:text-[#98ebe0] hover:underline cursor-pointer"
            >
              <Download className="h-3 w-3" />
              {t.archDownloadRawTl}
            </button>
          </div>
        </div>

        {/* Grid of Live Sets */}
        {filteredSets.length === 0 ? (
          <div className="rounded-2xl border border-[#232c3a] bg-[#12171f] p-10 text-center">
            <p className="font-display text-2xl font-bold text-[#f4ede2]">{t.archEmptyTitle}</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setYearFilter('all');
                setOnly2027(false);
                setOnlyTracklist(false);
              }}
              className="mt-4 rounded-xl bg-[#e57348] px-4 py-2 text-xs font-bold text-[#0b0e12] cursor-pointer"
            >
              {t.archEmptyReset(sets.length)}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredSets.map((item) => {
              const isSelected = activeSet?.id === item.id;
              const primary2027 = item.matched2027[0];
              const st = primary2027 ? statuses[primary2027.id] : undefined;

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => selectSet(item, true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectSet(item, true);
                    }
                  }}
                  className={`group flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? 'border-[#e57348] ring-2 ring-[#e57348]/35 bg-[#171e27]'
                      : 'border-[#222934] bg-[#13181f] hover:border-[#3c485a]'
                  }`}
                >
                  {/* 16:9 Live Video Thumbnail */}
                  <div className="relative aspect-video w-full overflow-hidden bg-black">
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#13181f] via-transparent to-[#0b0e12]/40" />

                    {/* Top-left Year Badge */}
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider backdrop-blur-md border ${
                          item.year === 2026
                            ? 'bg-[#0b0e12]/80 text-[#ff9c6e] border-[#e57348]/50'
                            : 'bg-[#0b0e12]/80 text-[#6ad6c6] border-[#4fb8a9]/50'
                        }`}
                      >
                        {item.year}
                      </span>
                      {item.in2027 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0b0e12]/80 backdrop-blur-md border border-[#f5c87a]/45 px-2 py-0.5 text-[10px] font-semibold text-[#f5c87a]">
                          <Sparkles className="h-2.5 w-2.5" /> 2027
                        </span>
                      )}
                      {TRACKLISTS.youtube[item.ytId] && (
                        <span
                          title={t.tlTracksCount(TRACKLISTS.youtube[item.ytId].tracks.length)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#0b0e12]/80 backdrop-blur-md border border-[#4fb8a9]/45 px-2 py-0.5 text-[10px] font-semibold text-[#6ad6c6]"
                        >
                          <ListMusic className="h-2.5 w-2.5" />
                          {TRACKLISTS.youtube[item.ytId].tracks.length}
                        </span>
                      )}
                    </div>

                    {/* Top-right Duration */}
                    {item.duration && (
                      <span className="absolute top-2.5 right-2.5 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#ece5da]">
                        {item.duration}
                      </span>
                    )}

                    {/* Play Overlay */}
                    <div className="absolute bottom-2.5 right-2.5">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full shadow-lg transition-all ${
                          isSelected
                            ? 'bg-[#e57348] text-[#0b0e12]'
                            : 'bg-[#0b0e12]/85 text-[#f4ede2] border border-white/15 group-hover:bg-[#e57348] group-hover:text-[#0b0e12] group-hover:scale-105'
                        }`}
                      >
                        <Play className="h-4 w-4 fill-current translate-x-0.5" />
                      </div>
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="flex flex-1 flex-col p-3.5 pt-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[15px] font-bold leading-snug text-[#f6f0e6] group-hover:text-[#ff9c6e] transition-colors line-clamp-1">
                        {item.artistName}
                      </h3>
                      {st === 'must_see' && (
                        <Star className="h-4 w-4 shrink-0 text-[#e57348] fill-current" />
                      )}
                      {st === 'maybe' && (
                        <Heart className="h-4 w-4 shrink-0 text-[#4fb8a9] fill-current" />
                      )}
                      {st === 'known' && (
                        <Check className="h-4 w-4 shrink-0 text-[#4f87e8]" />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[#8d97a6] line-clamp-1">
                      Live from Balance Croatia {item.year}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT: Sticky Desktop Live Set Player */}
      {isDesktop && <aside className="sticky top-4">{renderPlayerContent(false)}</aside>}

      {/* MOBILE STICKY MINI BAR FOR ARCHIVE */}
      {!isDesktop && activeSet && !mobileSheetOpen && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-white/12 bg-[#10151c]/95 backdrop-blur-xl px-3.5 py-2.5 shadow-2xl">
          <div className="flex items-center gap-3">
            <img
              src={activeSet.thumbnail}
              alt={activeSet.artistName}
              onClick={() => setMobileSheetOpen(true)}
              className="h-11 w-16 rounded-lg object-cover border border-white/10 shrink-0 cursor-pointer"
            />
            <div onClick={() => setMobileSheetOpen(true)} className="min-w-0 flex-1 cursor-pointer">
              <p className="truncate text-sm font-bold text-[#f6f0e6]">{activeSet.artistName}</p>
              <p className="truncate text-[11px] text-[#959fae]">
                Balance Croatia {activeSet.year} • {activeSet.duration}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#e57348] px-3 py-2 text-xs font-bold text-[#0b0e12]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {t.archMobileWatch}
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MOBILE SHEET MODAL */}
      {!isDesktop && activeSet && mobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-sm p-2"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div className="w-full" onClick={(e) => e.stopPropagation()}>
            {renderPlayerContent(true)}
          </div>
        </div>
      )}
    </div>
  );
};
