import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Shuffle,
  SlidersHorizontal,
  Share2,
  MapPin,
  Calendar,
  Sparkles,
  Play,
  ChevronUp,
  X,
  Disc3,
  Crown,
  Keyboard,
  Users,
  Video,
  Flame,
  Download,
} from 'lucide-react';
import rawArtists from './data/artists.json';
import rawArchiveSets from './data/archiveSets.json';
import { ArchiveSet, Artist, DiscoveryStatus, PlayerSource, UserState } from './types';
import { ArtistCard } from './components/ArtistCard';
import { PlayerPanel } from './components/PlayerPanel';
import { ExportModal } from './components/ExportModal';
import { ArchiveSection } from './components/ArchiveSection';
import { readSharedListFromUrl, SharedListData } from './utils/shareList';
import {
  flushSessionToStorage,
  loadSessionState,
  saveActiveTab,
  saveLineupSession,
  saveTabScrollY,
  shouldAutoResumeOnReload,
} from './utils/sessionState';
import {
  detectInitialLang,
  Lang,
  LANG_STORAGE_KEY,
  translateCountry,
  TRANSLATIONS,
} from './i18n';

const ARTISTS: Artist[] = rawArtists as Artist[];
const ARCHIVE_SETS: ArchiveSet[] = rawArchiveSets as ArchiveSet[];
const STORAGE_KEY = 'balance_croatia_2027_state_v1';

const ALL_GENRES = [
  'Progressive House',
  'Melodic Techno',
  'Organic & Deep',
  'Tech House & Groove',
  'Breaks & Electronica',
  'Dark & Hypnotic',
];

type StatusFilter = 'all' | DiscoveryStatus;
type CompareFilter = 'all' | 'matches' | 'friend_must' | 'friend_recs';
type TierFilter = 'all' | 'headliners' | 'discover';
type SortMode = 'alpha' | 'unheard_first' | 'headliners_first' | 'must_see_first' | 'shuffle';

function loadUserState(): UserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { statuses: {}, notes: {}, listened: {} };
    const parsed = JSON.parse(raw);
    return {
      statuses: parsed.statuses || {},
      notes: parsed.notes || {},
      listened: parsed.listened || {},
    };
  } catch {
    return { statuses: {}, notes: {}, listened: {} };
  }
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

function resolveValidSource(artist: Artist | undefined, preferred: PlayerSource | null): PlayerSource {
  if (!artist) return 'soundcloud';
  if (preferred === 'soundcloud' && artist.scUrl) return 'soundcloud';
  if (preferred === 'youtube' && artist.ytId) return 'youtube';
  if (preferred === 'spotify' && artist.spEmbed) return 'spotify';
  return artist.defaultSource;
}

export default function App() {
  const isDesktop = useIsDesktop();
  const [lang, setLang] = useState<Lang>(detectInitialLang);
  const t = TRANSLATIONS[lang];
  const [activeTab, setActiveTab] = useState<'lineup' | 'archive'>(
    () => loadSessionState().activeTab
  );
  const [userState, setUserState] = useState<UserState>(loadUserState);
  const [sharedList, setSharedList] = useState<SharedListData | null>(() =>
    typeof window !== 'undefined' ? readSharedListFromUrl(ARTISTS) : null
  );
  const [compareFilter, setCompareFilter] = useState<CompareFilter>('all');
  const [confirmApplyShared, setConfirmApplyShared] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const savedId = loadSessionState().lineup.selectedId;
    if (savedId && ARTISTS.some((a) => a.id === savedId)) return savedId;
    return ARTISTS[0]?.id ?? null;
  });
  const [shouldAutoplay, setShouldAutoplay] = useState<boolean>(
    () => loadSessionState().activeTab === 'lineup' && shouldAutoResumeOnReload()
  );
  const [playerSource, setPlayerSource] = useState<PlayerSource>(() => {
    const sess = loadSessionState();
    const art =
      (sess.lineup.selectedId && ARTISTS.find((a) => a.id === sess.lineup.selectedId)) ||
      ARTISTS[0];
    return resolveValidSource(art, sess.lineup.playerSource);
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Filters (hydrated from saved session)
  const [search, setSearch] = useState<string>(() => loadSessionState().lineup.search);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    () => loadSessionState().lineup.statusFilter
  );
  const [tierFilter, setTierFilter] = useState<TierFilter>(
    () => loadSessionState().lineup.tierFilter
  );
  const [genreFilter, setGenreFilter] = useState<string>(
    () => loadSessionState().lineup.genreFilter
  );
  const [countryFilter, setCountryFilter] = useState<string>(
    () => loadSessionState().lineup.countryFilter
  );
  const [balanceMixOnly, setBalanceMixOnly] = useState<boolean>(
    () => loadSessionState().lineup.balanceMixOnly
  );
  const [sortMode, setSortMode] = useState<SortMode>(() => loadSessionState().lineup.sortMode);
  const [shuffleSeed, setShuffleSeed] = useState<number>(
    () => loadSessionState().lineup.shuffleSeed
  );
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(
    () => loadSessionState().lineup.showAdvancedFilters
  );
  const [showExportModal, setShowExportModal] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const scrollRestoredRef = useRef(false);

  // Persist lineup session state changes
  useEffect(() => {
    saveLineupSession({
      selectedId,
      playerSource,
      search,
      statusFilter,
      tierFilter,
      genreFilter,
      countryFilter,
      balanceMixOnly,
      sortMode,
      shuffleSeed,
      showAdvancedFilters,
    });
  }, [
    selectedId,
    playerSource,
    search,
    statusFilter,
    tierFilter,
    genreFilter,
    countryFilter,
    balanceMixOnly,
    sortMode,
    shuffleSeed,
    showAdvancedFilters,
  ]);

  // Restore scroll position on initial page load & persist scroll on F5 / browsing
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    const targetY = loadSessionState().scrollYByTab[activeTabRef.current] || 0;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (targetY > 0) {
          window.scrollTo({ top: targetY, behavior: 'auto' });
        }
        window.setTimeout(() => {
          scrollRestoredRef.current = true;
        }, 60);
      });
    });

    const onScroll = () => {
      if (!scrollRestoredRef.current) return;
      saveTabScrollY(activeTabRef.current, window.scrollY);
    };

    const onUnload = () => {
      if (scrollRestoredRef.current) {
        saveTabScrollY(activeTabRef.current, window.scrollY);
      }
      flushSessionToStorage();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  const switchTab = useCallback((nextTab: 'lineup' | 'archive') => {
    if (nextTab === activeTabRef.current) return;
    if (scrollRestoredRef.current) {
      saveTabScrollY(activeTabRef.current, window.scrollY);
    }
    scrollRestoredRef.current = false;
    setActiveTab(nextTab);
    saveActiveTab(nextTab);
    const nextY = loadSessionState().scrollYByTab[nextTab] || 0;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: nextY, behavior: 'auto' });
        window.setTimeout(() => {
          scrollRestoredRef.current = true;
        }, 60);
      });
    });
  }, []);

  const scWidgetActionsRef = useRef<{
    togglePlay: () => void;
    jumpForward: (minutes: number) => void;
  } | null>(null);

  // Persist language and update document title/lang
  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
    document.documentElement.lang = lang;
    document.title = TRANSLATIONS[lang].pageTitle;
  }, [lang]);

  // Listen for hash changes (e.g. pasting another friend's share link)
  useEffect(() => {
    const onHash = () => {
      const parsed = readSharedListFromUrl(ARTISTS);
      setSharedList(parsed);
      setCompareFilter('all');
      setConfirmApplyShared(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const dismissSharedList = useCallback(() => {
    setSharedList(null);
    setCompareFilter('all');
    setConfirmApplyShared(false);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const applySharedAsMine = useCallback(() => {
    if (!sharedList) return;
    setUserState((prev) => ({
      ...prev,
      statuses: { ...sharedList.statuses },
    }));
    dismissSharedList();
  }, [sharedList, dismissSharedList]);

  // Save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch {
      // Ignore storage quota errors
    }
  }, [userState]);

  const getStatus = useCallback(
    (id: string): DiscoveryStatus => userState.statuses[id] || 'unheard',
    [userState.statuses]
  );

  const countries = useMemo(() => {
    const counts = new Map<string, number>();
    ARTISTS.forEach((a) => counts.set(a.country, (counts.get(a.country) || 0) + 1));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, []);

  const stats = useMemo(() => {
    let must_see = 0;
    let maybe = 0;
    let known = 0;
    let skip = 0;
    let unheard = 0;
    ARTISTS.forEach((a) => {
      const st = userState.statuses[a.id] || 'unheard';
      if (st === 'must_see') must_see++;
      else if (st === 'maybe') maybe++;
      else if (st === 'known') known++;
      else if (st === 'skip') skip++;
      else unheard++;
    });
    const reviewed = ARTISTS.length - unheard;
    return { must_see, maybe, known, skip, unheard, reviewed, total: ARTISTS.length };
  }, [userState.statuses]);

  const compareStats = useMemo(() => {
    if (!sharedList) return null;
    let matches = 0;
    let friendMust = 0;
    let friendMaybe = 0;
    let friendRecs = 0;
    ARTISTS.forEach((a) => {
      const mySt = userState.statuses[a.id] || 'unheard';
      const frSt = sharedList.statuses[a.id] || 'unheard';
      const myLikes = mySt === 'must_see' || mySt === 'maybe';
      const frLikes = frSt === 'must_see' || frSt === 'maybe';
      if (frSt === 'must_see') friendMust++;
      if (frSt === 'maybe') friendMaybe++;
      if (myLikes && frLikes) matches++;
      if (frLikes && mySt === 'unheard') friendRecs++;
    });
    return { matches, friendMust, friendMaybe, friendRecs };
  }, [sharedList, userState.statuses]);

  const filteredArtists = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ARTISTS.filter((a) => {
      const st = getStatus(a.id);
      if (sharedList && compareFilter !== 'all') {
        const frSt = sharedList.statuses[a.id] || 'unheard';
        const myLikes = st === 'must_see' || st === 'maybe';
        const frLikes = frSt === 'must_see' || frSt === 'maybe';
        if (compareFilter === 'matches' && !(myLikes && frLikes)) return false;
        if (compareFilter === 'friend_must' && frSt !== 'must_see') return false;
        if (compareFilter === 'friend_recs' && !(frLikes && st === 'unheard')) return false;
      }
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (tierFilter === 'headliners' && !a.isHeadliner) return false;
      if (tierFilter === 'discover' && a.isHeadliner) return false;
      if (genreFilter !== 'all' && !a.genres.includes(genreFilter)) return false;
      if (countryFilter !== 'all' && a.country !== countryFilter) return false;
      if (balanceMixOnly && !a.hasBalanceMix) return false;
      if (q) {
        const hay = `${a.name} ${a.country} ${translateCountry(a.country, 'en')} ${translateCountry(
          a.country,
          'de'
        )} ${a.genres.join(' ')} ${a.labels.join(' ')} ${a.tagline} ${a.bio} ${
          userState.notes[a.id] || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortMode === 'alpha') {
      // Already sorted A-Z
    } else if (sortMode === 'unheard_first') {
      const rank: Record<DiscoveryStatus, number> = {
        unheard: 0,
        maybe: 1,
        must_see: 2,
        known: 3,
        skip: 4,
      };
      sorted.sort((a, b) => rank[getStatus(a.id)] - rank[getStatus(b.id)]);
    } else if (sortMode === 'headliners_first') {
      sorted.sort((a, b) => Number(b.isHeadliner) - Number(a.isHeadliner));
    } else if (sortMode === 'must_see_first') {
      const rank: Record<DiscoveryStatus, number> = {
        must_see: 0,
        maybe: 1,
        unheard: 2,
        known: 3,
        skip: 4,
      };
      sorted.sort((a, b) => rank[getStatus(a.id)] - rank[getStatus(b.id)]);
    } else if (sortMode === 'shuffle') {
      // Deterministic pseudo-random based on shuffleSeed
      sorted.sort((a, b) => {
        const hash = (str: string) => {
          let h = shuffleSeed * 2654435761;
          for (let i = 0; i < str.length; i++) {
            h = Math.imul(h ^ str.charCodeAt(i), 2246822519);
          }
          return (h >>> 0) % 10000;
        };
        return hash(a.id) - hash(b.id);
      });
    }
    return sorted;
  }, [
    search,
    statusFilter,
    tierFilter,
    genreFilter,
    countryFilter,
    balanceMixOnly,
    sortMode,
    shuffleSeed,
    getStatus,
    userState.notes,
    sharedList,
    compareFilter,
  ]);

  const selectedArtist = useMemo(
    () => ARTISTS.find((a) => a.id === selectedId) ?? null,
    [selectedId]
  );

  const selectArtist = useCallback((artist: Artist, autoplayNow = true, openMobile = false) => {
    setSelectedId(artist.id);
    setPlayerSource(artist.defaultSource);
    setShouldAutoplay(autoplayNow);
    setUserState((prev) =>
      prev.listened[artist.id]
        ? prev
        : { ...prev, listened: { ...prev.listened, [artist.id]: true } }
    );
    if (openMobile) {
      setMobileDrawerOpen(true);
    }
  }, []);

  const handleStatusChange = useCallback((artistId: string, status: DiscoveryStatus) => {
    setUserState((prev) => {
      const next = { ...prev.statuses };
      if (status === 'unheard') {
        delete next[artistId];
      } else {
        next[artistId] = status;
      }
      return { ...prev, statuses: next };
    });
  }, []);

  const handleNoteChange = useCallback((artistId: string, note: string) => {
    setUserState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [artistId]: note },
    }));
  }, []);

  const handlePrev = useCallback(() => {
    const pool = filteredArtists.length > 0 ? filteredArtists : ARTISTS;
    const idx = pool.findIndex((a) => a.id === selectedId);
    const nextIdx = idx <= 0 ? pool.length - 1 : idx - 1;
    selectArtist(pool[nextIdx], true);
  }, [filteredArtists, selectedId, selectArtist]);

  const handleNext = useCallback(() => {
    const pool = filteredArtists.length > 0 ? filteredArtists : ARTISTS;
    const idx = pool.findIndex((a) => a.id === selectedId);
    const nextIdx = idx < 0 || idx >= pool.length - 1 ? 0 : idx + 1;
    selectArtist(pool[nextIdx], true);
  }, [filteredArtists, selectedId, selectArtist]);

  const handleShuffleUnheard = useCallback(() => {
    // Prefer unheard artists in current filter; fall back to any unheard; fall back to any artist
    const filteredUnheard = filteredArtists.filter(
      (a) => getStatus(a.id) === 'unheard' && a.id !== selectedId
    );
    const allUnheard = ARTISTS.filter((a) => getStatus(a.id) === 'unheard' && a.id !== selectedId);
    const pool =
      filteredUnheard.length > 0
        ? filteredUnheard
        : allUnheard.length > 0
        ? allUnheard
        : ARTISTS.filter((a) => a.id !== selectedId);
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setActiveTab('lineup');
    saveActiveTab('lineup');
    selectArtist(pick, true, window.innerWidth < 1024);
  }, [filteredArtists, getStatus, selectedId, selectArtist]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (showExportModal || activeTab !== 'lineup') return;

      if (e.code === 'Space') {
        e.preventDefault();
        scWidgetActionsRef.current?.togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleShuffleUnheard();
      } else if (e.key.toLowerCase() === 'j') {
        e.preventDefault();
        scWidgetActionsRef.current?.jumpForward(10);
      } else if (selectedArtist && ['1', '2', '3', '4'].includes(e.key)) {
        const map: Record<string, DiscoveryStatus> = {
          '1': 'must_see',
          '2': 'maybe',
          '3': 'known',
          '4': 'skip',
        };
        const target = map[e.key];
        const curr = getStatus(selectedArtist.id);
        handleStatusChange(selectedArtist.id, curr === target ? 'unheard' : target);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showExportModal,
    activeTab,
    handleNext,
    handlePrev,
    handleShuffleUnheard,
    selectedArtist,
    getStatus,
    handleStatusChange,
  ]);

  const activeFilterCount =
    (tierFilter !== 'all' ? 1 : 0) +
    (genreFilter !== 'all' ? 1 : 0) +
    (countryFilter !== 'all' ? 1 : 0) +
    (balanceMixOnly ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCompareFilter('all');
    setTierFilter('all');
    setGenreFilter('all');
    setCountryFilter('all');
    setBalanceMixOnly(false);
    setSortMode('alpha');
  };

  const sharedFriendName = sharedList ? sharedList.name || t.defaultFriendName : undefined;

  return (
    <div className="min-h-screen pb-24 lg:pb-10">
      {/* Top Hero Header */}
      <header className="border-b border-white/8 bg-[#0c1015]/80 backdrop-blur-xl">
        <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#e57348]">
                <span>Balance Croatia 2027</span>
                <span className="text-white/20">•</span>
                <span className="inline-flex items-center gap-1 text-[#6ad6c6]">
                  <Calendar className="h-3.5 w-3.5" /> {t.dates}
                </span>
                <span className="text-white/20">•</span>
                <span className="inline-flex items-center gap-1 text-[#c6bfb3]">
                  <MapPin className="h-3.5 w-3.5" /> The Garden Resort, Tisno
                </span>
              </div>
              <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#f8f2e8]">
                {t.heroTitlePrefix}{' '}
                <span className="italic text-[#ff9c6e]">{t.heroTitleAccent}</span>
              </h1>
              <p className="mt-1 max-w-2xl text-xs sm:text-sm text-[#9ba4b2]">{t.heroSubtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Language Switcher: RU / EN / DE */}
              <div
                role="group"
                aria-label="Language"
                className="inline-flex items-center rounded-xl border border-[#2c3647] bg-[#131922] p-0.5"
              >
                {(['ru', 'en', 'de'] as Lang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      lang === code
                        ? 'bg-[#f4ede2] text-[#0b0e12] shadow-sm'
                        : 'text-[#8e98a7] hover:text-[#f4ede2]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleShuffleUnheard}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#e57348] to-[#dc5e36] px-4 py-2.5 text-sm font-bold text-[#0b0e12] shadow-lg shadow-[#e57348]/25 hover:brightness-110 transition-all cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {t.btnDiscoverUnknown}
              </button>

              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c3647] bg-[#161d27] px-3.5 py-2.5 text-sm font-semibold text-[#e6dfd3] hover:bg-[#202937] transition-colors cursor-pointer"
              >
                <Share2 className="h-4 w-4 text-[#4fb8a9]" />
                {t.btnShare}
                {stats.must_see + stats.maybe > 0 && (
                  <span className="rounded-full bg-[#e57348]/25 px-1.5 py-0.5 text-[11px] font-bold text-[#ff9c6e]">
                    {stats.must_see + stats.maybe}
                  </span>
                )}
              </button>

              <a
                href="https://github.com/Smasherr/balance-croatia-2027"
                target="_blank"
                rel="noreferrer"
                title="GitHub — Star / Fork"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c3647] bg-[#161d27] px-3 py-2.5 text-sm font-semibold text-[#c5cedb] hover:border-[#f5c87a]/45 hover:bg-[#202937] hover:text-[#f8f2e8] transition-colors"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14 0 1.54-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
                <span className="hidden sm:inline">GitHub</span>
              </a>

              <button
                type="button"
                onClick={() => setShowShortcuts((v) => !v)}
                title={t.shortcutsTitle}
                className="hidden lg:inline-flex items-center justify-center rounded-xl border border-[#2c3647] bg-[#161d27] p-2.5 text-[#9ba4b2] hover:bg-[#202937] hover:text-white transition-colors cursor-pointer"
              >
                <Keyboard className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Main Section Switcher Tabs */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => switchTab('lineup')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'lineup'
                  ? 'bg-[#f4ede2] text-[#0b0e12] shadow-md'
                  : 'border border-[#283242] bg-[#131922] text-[#b4becb] hover:border-[#3e4c63] hover:text-white'
              }`}
            >
              <Users className="h-4 w-4" />
              {t.tabLineup}
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                  activeTab === 'lineup' ? 'bg-[#0b0e12]/15 text-[#0b0e12]' : 'bg-[#1e2633] text-[#8d97a6]'
                }`}
              >
                {ARTISTS.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('archive')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'archive'
                  ? 'bg-[#f4ede2] text-[#0b0e12] shadow-md'
                  : 'border border-[#283242] bg-[#131922] text-[#b4becb] hover:border-[#3e4c63] hover:text-white'
              }`}
            >
              <Video className="h-4 w-4 text-[#e57348]" />
              {t.tabArchive}
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                  activeTab === 'archive' ? 'bg-[#0b0e12]/15 text-[#0b0e12]' : 'bg-[#1e2633] text-[#8d97a6]'
                }`}
              >
                {ARCHIVE_SETS.length}
              </span>
            </button>
          </div>

          {/* Discovery Progress Bar */}
          {activeTab === 'lineup' && (
          <div className="mt-3.5 rounded-xl border border-white/6 bg-[#11161d]/90 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
              <span className="font-semibold text-[#e5ddd1]">
                {t.progressLabel}{' '}
                <span className="text-[#ff9c6e]">
                  {stats.reviewed} / {stats.total}
                </span>{' '}
                <span className="text-[#7c8796] font-normal">
                  {t.progressRemaining(stats.unheard)}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#ff9c6e]">
                  <span className="h-2 w-2 rounded-full bg-[#e57348]" /> {t.statusMustSee}: {stats.must_see}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#6ad6c6]">
                  <span className="h-2 w-2 rounded-full bg-[#4fb8a9]" /> {t.statusMaybe}: {stats.maybe}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#8db9ff]">
                  <span className="h-2 w-2 rounded-full bg-[#4f87e8]" /> {t.statusKnownShort}: {stats.known}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#8e96a3]">
                  <span className="h-2 w-2 rounded-full bg-[#4b525e]" /> {t.statusSkip}: {stats.skip}
                </span>
              </div>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#1d2430]">
              {stats.must_see > 0 && (
                <div
                  className="bg-[#e57348] transition-all duration-300"
                  style={{ width: `${(stats.must_see / stats.total) * 100}%` }}
                />
              )}
              {stats.maybe > 0 && (
                <div
                  className="bg-[#4fb8a9] transition-all duration-300"
                  style={{ width: `${(stats.maybe / stats.total) * 100}%` }}
                />
              )}
              {stats.known > 0 && (
                <div
                  className="bg-[#4f87e8] transition-all duration-300"
                  style={{ width: `${(stats.known / stats.total) * 100}%` }}
                />
              )}
              {stats.skip > 0 && (
                <div
                  className="bg-[#4b525e] transition-all duration-300"
                  style={{ width: `${(stats.skip / stats.total) * 100}%` }}
                />
              )}
            </div>
          </div>
          )}

          {showShortcuts && activeTab === 'lineup' && (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-[#2a3444] bg-[#141a23] px-3.5 py-2 text-[11px] text-[#aeb7c4]">
              <span className="font-semibold text-[#f4ede2]">{t.shortcutsTitle}:</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">Space</kbd> {t.scPlayPause}</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">← / →</kbd> {t.scPrevNext}</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">R</kbd> {t.scRandom}</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">J</kbd> {t.scJump10}</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">1</kbd> {t.statusMustSee}</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">2</kbd> {t.statusMaybe}</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">3</kbd> {t.statusKnownShort}</span>
              <span><kbd className="rounded bg-[#222b38] px-1.5 py-0.5 text-white">4</kbd> {t.statusSkip}</span>
            </div>
          )}
        </div>
      </header>

      {/* FRIEND COMPARISON BANNER */}
      {sharedList && sharedFriendName && compareStats && activeTab === 'lineup' && (
        <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
          <div className="rounded-2xl border border-[#e57348]/45 bg-gradient-to-r from-[#1c1618] via-[#151a22] to-[#121a20] p-4 shadow-xl">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e57348]/20 text-[#ff9c6e] border border-[#e57348]/35">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-[#f8f2e8]">
                      {t.compareTitle}{' '}
                      <span className="text-[#ff9c6e]">{sharedFriendName}</span>
                    </h2>
                    <span className="rounded-full bg-[#e57348]/20 px-2 py-0.5 text-[11px] font-bold text-[#ffb18d]">
                      {t.statusMustSee}: {compareStats.friendMust}
                    </span>
                    {compareStats.friendMaybe > 0 && (
                      <span className="rounded-full bg-[#4fb8a9]/20 px-2 py-0.5 text-[11px] font-bold text-[#6ad6c6]">
                        {t.statusMaybe}: {compareStats.friendMaybe}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#a5aebc]">
                    {t.compareDesc(sharedFriendName)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!confirmApplyShared ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (stats.reviewed === 0) {
                        applySharedAsMine();
                      } else {
                        setConfirmApplyShared(true);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c3647] bg-[#18202b] px-3 py-1.5 text-xs font-semibold text-[#dbe2ec] hover:bg-[#232e3d] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#4fb8a9]" />
                    {t.compareApply}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={applySharedAsMine}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#4fb8a9] px-3 py-1.5 text-xs font-bold text-[#0b0e12] cursor-pointer"
                  >
                    {t.compareApplyConfirm(stats.reviewed)}
                  </button>
                )}

                <button
                  type="button"
                  onClick={dismissSharedList}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#141a22] px-2.5 py-1.5 text-xs font-semibold text-[#9aa3b1] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  {t.compareClose}
                </button>
              </div>
            </div>

            {/* Quick Comparison Filter Pills */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-3">
              <button
                type="button"
                onClick={() => setCompareFilter('all')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  compareFilter === 'all'
                    ? 'bg-[#f4ede2] text-[#0b0e12]'
                    : 'bg-[#171f2a] text-[#b4becb] hover:bg-[#222c3b]'
                }`}
              >
                {t.compareAll}
              </button>

              <button
                type="button"
                onClick={() => setCompareFilter(compareFilter === 'matches' ? 'all' : 'matches')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  compareFilter === 'matches'
                    ? 'bg-[#e57348] text-[#0b0e12] shadow-md shadow-[#e57348]/25'
                    : 'border border-[#e57348]/40 bg-[#e57348]/15 text-[#ffb18d] hover:bg-[#e57348]/25'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                {t.compareMatches(compareStats.matches)}
              </button>

              <button
                type="button"
                onClick={() =>
                  setCompareFilter(compareFilter === 'friend_must' ? 'all' : 'friend_must')
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  compareFilter === 'friend_must'
                    ? 'bg-[#f5c87a] text-[#0b0e12]'
                    : 'border border-[#f5c87a]/35 bg-[#f5c87a]/10 text-[#f5c87a] hover:bg-[#f5c87a]/20'
                }`}
              >
                {t.compareFriendMust(sharedFriendName, compareStats.friendMust)}
              </button>

              <button
                type="button"
                onClick={() =>
                  setCompareFilter(compareFilter === 'friend_recs' ? 'all' : 'friend_recs')
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  compareFilter === 'friend_recs'
                    ? 'bg-[#4fb8a9] text-[#0b0e12]'
                    : 'border border-[#4fb8a9]/35 bg-[#4fb8a9]/12 text-[#6ad6c6] hover:bg-[#4fb8a9]/20'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.compareFriendRecs(sharedFriendName, compareStats.friendRecs)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Split */}
      <main className="mx-auto max-w-[1440px] px-4 pt-5 sm:px-6">
        {activeTab === 'archive' ? (
          <ArchiveSection
            sets={ARCHIVE_SETS}
            t={t}
            statuses={userState.statuses}
            isDesktop={isDesktop}
            onStatusChange={handleStatusChange}
            onOpenInLineup={(artistId) => {
              const target = ARTISTS.find((a) => a.id === artistId);
              switchTab('lineup');
              if (target) {
                setSearch('');
                setStatusFilter('all');
                setCompareFilter('all');
                setTierFilter('all');
                setGenreFilter('all');
                setCountryFilter('all');
                setBalanceMixOnly(false);
                selectArtist(target, true, !isDesktop);
              }
            }}
          />
        ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_450px] lg:gap-6 items-start">
          {/* LEFT COLUMN: Filters + Artist Grid */}
          <div className="min-w-0">
            {/* Search + Status Tabs + Filter Toggle */}
            <div className="space-y-3 mb-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c8797]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.searchPlaceholder}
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

                <div className="flex items-center gap-2">
                  <select
                    value={sortMode}
                    onChange={(e) => {
                      const val = e.target.value as SortMode;
                      setSortMode(val);
                      if (val === 'shuffle') setShuffleSeed((s) => s + 1);
                    }}
                    className="rounded-xl border border-[#252f3d] bg-[#12171f] px-3 py-2.5 text-xs font-semibold text-[#dce2eb] focus:border-[#e57348]/70 focus:outline-none cursor-pointer"
                  >
                    <option value="alpha">{t.sortAlpha}</option>
                    <option value="unheard_first">{t.sortUnheard}</option>
                    <option value="headliners_first">{t.sortHeadliners}</option>
                    <option value="must_see_first">{t.sortMustSee}</option>
                    <option value="shuffle">{t.sortShuffle}</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      showAdvancedFilters || activeFilterCount > 0
                        ? 'border-[#e57348]/60 bg-[#e57348]/15 text-[#ff9c6e]'
                        : 'border-[#252f3d] bg-[#12171f] text-[#cbd3de] hover:bg-[#1a222d]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {t.filtersBtn}
                    {activeFilterCount > 0 && (
                      <span className="rounded-full bg-[#e57348] px-1.5 text-[10px] font-bold text-[#0b0e12]">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Status Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { key: 'all', label: t.statusAll, count: stats.total },
                    { key: 'unheard', label: t.statusUnheard, count: stats.unheard },
                    { key: 'must_see', label: `${t.statusMustSee} ★`, count: stats.must_see },
                    { key: 'maybe', label: t.statusMaybe, count: stats.maybe },
                    { key: 'known', label: t.statusKnown, count: stats.known },
                    { key: 'skip', label: t.statusSkip, count: stats.skip },
                  ] as { key: StatusFilter; label: string; count: number }[]
                ).map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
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
              </div>

              {/* Collapsible Advanced Filters */}
              {showAdvancedFilters && (
                <div className="rounded-2xl border border-[#242e3c] bg-[#11161e] p-3.5 space-y-3">
                  {/* Tier & Balance Mix */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7d8898] mr-1">
                      {t.tierLabel}
                    </span>
                    {(
                      [
                        { key: 'all', label: t.tierAll },
                        { key: 'discover', label: t.tierDiscover },
                        { key: 'headliners', label: t.tierHeadliners },
                      ] as { key: TierFilter; label: string }[]
                    ).map((tier) => (
                      <button
                        key={tier.key}
                        type="button"
                        onClick={() => setTierFilter(tier.key)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          tierFilter === tier.key
                            ? 'bg-[#e57348] text-[#0b0e12]'
                            : 'bg-[#1a222d] text-[#b4becb] hover:bg-[#242e3d]'
                        }`}
                      >
                        {tier.key === 'headliners' && <Crown className="h-3 w-3" />}
                        {tier.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setBalanceMixOnly((v) => !v)}
                      className={`ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        balanceMixOnly
                          ? 'bg-[#4fb8a9] text-[#0b0e12]'
                          : 'bg-[#1a222d] text-[#6ad6c6] hover:bg-[#242e3d]'
                      }`}
                    >
                      <Disc3 className="h-3 w-3" />
                      {t.balanceMixOnly}
                    </button>
                  </div>

                  {/* Genres */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7d8898] mr-1">
                      {t.vibeLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGenreFilter('all')}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        genreFilter === 'all'
                          ? 'bg-[#f4ede2] text-[#0b0e12]'
                          : 'bg-[#1a222d] text-[#aeb7c4] hover:bg-[#242e3d]'
                      }`}
                    >
                      {t.vibeAny}
                    </button>
                    {ALL_GENRES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGenreFilter(genreFilter === g ? 'all' : g)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          genreFilter === g
                            ? 'bg-[#4fb8a9] text-[#0b0e12]'
                            : 'bg-[#1a222d] text-[#aeb7c4] hover:bg-[#242e3d]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>

                  {/* Country + Reset */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/6">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7d8898]">
                        {t.countryLabel}
                      </span>
                      <select
                        value={countryFilter}
                        onChange={(e) => setCountryFilter(e.target.value)}
                        className="rounded-lg border border-[#2a3444] bg-[#181f29] px-2.5 py-1 text-xs font-medium text-[#e6dfd3] focus:outline-none cursor-pointer"
                      >
                        <option value="all">{t.countryAll(countries.length)}</option>
                        {countries.map(([country, count]) => (
                          <option key={country} value={country}>
                            {translateCountry(country, lang)} ({count})
                          </option>
                        ))}
                      </select>
                    </div>

                    {(activeFilterCount > 0 || search || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="text-xs font-semibold text-[#e57348] hover:underline cursor-pointer"
                      >
                        {t.resetFilters}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Result Counter */}
            <div className="mb-3 flex items-center justify-between text-xs text-[#8893a3]">
              <span>{t.showingArtists(filteredArtists.length, ARTISTS.length)}</span>
              {sortMode === 'shuffle' && (
                <button
                  type="button"
                  onClick={() => setShuffleSeed((s) => s + 1)}
                  className="inline-flex items-center gap-1 text-[#4fb8a9] hover:underline cursor-pointer"
                >
                  <Shuffle className="h-3 w-3" /> {t.reshuffle}
                </button>
              )}
            </div>

            {/* Artist Grid */}
            {filteredArtists.length === 0 ? (
              <div className="rounded-2xl border border-[#232c3a] bg-[#12171f] p-10 text-center">
                <p className="font-display text-2xl font-bold text-[#f4ede2]">{t.emptyTitle}</p>
                <p className="mt-1 text-sm text-[#8e97a6]">{t.emptyDesc}</p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl bg-[#e57348] px-4 py-2 text-xs font-bold text-[#0b0e12] hover:bg-[#ef855d] cursor-pointer"
                >
                  {t.emptyReset}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredArtists.map((artist) => (
                  <ArtistCard
                    key={artist.id}
                    artist={artist}
                    lang={lang}
                    t={t}
                    status={getStatus(artist.id)}
                    friendName={sharedFriendName}
                    friendStatus={sharedList?.statuses[artist.id]}
                    isSelected={selectedId === artist.id}
                    isPlaying={selectedId === artist.id && isPlaying}
                    hasNote={Boolean(userState.notes[artist.id]?.trim())}
                    isListened={Boolean(userState.listened[artist.id])}
                    onSelect={(a) => selectArtist(a, true, window.innerWidth < 1024)}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Desktop Player Panel (only mounted on desktop) */}
          {isDesktop && (
            <aside className="sticky top-4">
              <PlayerPanel
                artist={selectedArtist}
                lang={lang}
                t={t}
                status={selectedArtist ? getStatus(selectedArtist.id) : 'unheard'}
                friendName={sharedFriendName}
                friendStatus={selectedArtist ? sharedList?.statuses[selectedArtist.id] : undefined}
                note={selectedArtist ? userState.notes[selectedArtist.id] || '' : ''}
                autoplay={shouldAutoplay}
                source={playerSource}
                onSourceChange={setPlayerSource}
                onStatusChange={handleStatusChange}
                onNoteChange={handleNoteChange}
                onPrev={handlePrev}
                onNext={handleNext}
                onShuffleUnheard={handleShuffleUnheard}
                onPlayingStateChange={setIsPlaying}
                scWidgetActionsRef={scWidgetActionsRef}
              />
            </aside>
          )}
        </div>
        )}
      </main>

      {/* MOBILE STICKY MINI-PLAYER BAR */}
      {activeTab === 'lineup' && !isDesktop && selectedArtist && !mobileDrawerOpen && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-white/12 bg-[#10151c]/95 backdrop-blur-xl px-3.5 py-2.5 shadow-2xl">
          <div className="flex items-center gap-3">
            <img
              src={selectedArtist.photo}
              alt={selectedArtist.name}
              onClick={() => setMobileDrawerOpen(true)}
              className="h-11 w-11 rounded-lg object-cover object-top border border-white/10 shrink-0 cursor-pointer"
            />
            <div
              onClick={() => setMobileDrawerOpen(true)}
              className="min-w-0 flex-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold text-[#f6f0e6]">{selectedArtist.name}</p>
                {isPlaying && (
                  <span className="inline-flex items-end gap-0.5 h-3">
                    <span className="eq-bar h-2 w-0.5 bg-[#e57348]" />
                    <span className="eq-bar eq-bar-2 h-3 w-0.5 bg-[#e57348]" />
                    <span className="eq-bar eq-bar-3 h-2 w-0.5 bg-[#e57348]" />
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-[#959fae]">
                {selectedArtist.scTitle ||
                  selectedArtist.ytTitle ||
                  translateCountry(selectedArtist.country, lang)}
              </p>
            </div>

            <button
              type="button"
              onClick={handleShuffleUnheard}
              title={t.randomUnknownBtn}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1b232e] text-[#ff9c6e] border border-white/8"
            >
              <Shuffle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#e57348] px-3 py-2 text-xs font-bold text-[#0b0e12]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {t.mobilePlayerBtn}
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MOBILE PLAYER SHEET (kept mounted while collapsed so playback continues seamlessly) */}
      {activeTab === 'lineup' && !isDesktop && selectedArtist && (
        <div
          className={
            mobileDrawerOpen
              ? 'fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-sm p-2'
              : 'fixed -left-[9999px] top-0 w-[380px] opacity-0 pointer-events-none'
          }
          onClick={() => mobileDrawerOpen && setMobileDrawerOpen(false)}
        >
          <div className="w-full" onClick={(e) => e.stopPropagation()}>
            <PlayerPanel
              artist={selectedArtist}
              lang={lang}
              t={t}
              status={getStatus(selectedArtist.id)}
              friendName={sharedFriendName}
              friendStatus={sharedList?.statuses[selectedArtist.id]}
              note={userState.notes[selectedArtist.id] || ''}
              autoplay={shouldAutoplay}
              source={playerSource}
              onSourceChange={setPlayerSource}
              onStatusChange={handleStatusChange}
              onNoteChange={handleNoteChange}
              onPrev={handlePrev}
              onNext={handleNext}
              onShuffleUnheard={handleShuffleUnheard}
              onPlayingStateChange={setIsPlaying}
              onCloseMobile={() => setMobileDrawerOpen(false)}
              isMobileModal
              scWidgetActionsRef={scWidgetActionsRef}
            />
          </div>
        </div>
      )}

      {/* Subtle Footer with GitHub Star/Fork link */}
      <footer className="mx-auto mt-10 max-w-[1440px] border-t border-white/6 px-4 py-6 text-center text-xs text-[#7c8797] sm:px-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <span>Balance Croatia 2027 • Fan-made Lineup Explorer</span>
        <span className="text-white/15">•</span>
        <a
          href="https://github.com/Smasherr/balance-croatia-2027"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-[#c6d0dd] hover:text-[#ff9c6e] transition-colors"
        >
          Open-source on GitHub (Star / Fork ★)
        </a>
      </footer>

      {/* EXPORT / BACKUP MODAL */}
      {showExportModal && (
        <ExportModal
          artists={ARTISTS}
          lang={lang}
          t={t}
          userState={userState}
          onImport={(imported) => setUserState(imported)}
          onReset={() => setUserState({ statuses: {}, notes: {}, listened: {} })}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}
