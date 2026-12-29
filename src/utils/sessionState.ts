import { DiscoveryStatus, PlayerSource } from '../types';

export const SESSION_STORAGE_KEY = 'balance_croatia_2027_session_v1';
const MAX_SAVED_POSITIONS = 100;
const AUTO_RESUME_WINDOW_MS = 2 * 60 * 1000; // 2 minutes for F5 auto-resume

export type StatusFilterValue = 'all' | DiscoveryStatus;
export type TierFilterValue = 'all' | 'headliners' | 'discover';
export type SortModeValue =
  | 'alpha'
  | 'unheard_first'
  | 'headliners_first'
  | 'must_see_first'
  | 'shuffle';
export type ArchiveYearFilter = 'all' | 2026 | 2025;

export interface SessionState {
  activeTab: 'lineup' | 'archive';
  scrollYByTab: {
    lineup: number;
    archive: number;
  };
  lineup: {
    selectedId: string | null;
    playerSource: PlayerSource | null;
    search: string;
    statusFilter: StatusFilterValue;
    tierFilter: TierFilterValue;
    genreFilter: string;
    countryFilter: string;
    balanceMixOnly: boolean;
    sortMode: SortModeValue;
    shuffleSeed: number;
    showAdvancedFilters: boolean;
  };
  archive: {
    selectedSetId: string;
    yearFilter: ArchiveYearFilter;
    only2027: boolean;
    onlyTracklist: boolean;
    search: string;
    showScPlaylist: boolean;
  };
  playback: {
    wasPlaying: boolean;
    updatedAt: number;
    positions: Record<string, number>;
    order: string[];
  };
}

function createDefaultSession(): SessionState {
  return {
    activeTab: 'lineup',
    scrollYByTab: { lineup: 0, archive: 0 },
    lineup: {
      selectedId: null,
      playerSource: null,
      search: '',
      statusFilter: 'all',
      tierFilter: 'all',
      genreFilter: 'all',
      countryFilter: 'all',
      balanceMixOnly: false,
      sortMode: 'alpha',
      shuffleSeed: 1,
      showAdvancedFilters: false,
    },
    archive: {
      selectedSetId: '',
      yearFilter: 'all',
      only2027: false,
      onlyTracklist: false,
      search: '',
      showScPlaylist: false,
    },
    playback: {
      wasPlaying: false,
      updatedAt: 0,
      positions: {},
      order: [],
    },
  };
}

function readFromStorage(): SessionState {
  const def = createDefaultSession();
  if (typeof window === 'undefined') return def;
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return def;

    return {
      activeTab: p.activeTab === 'archive' ? 'archive' : 'lineup',
      scrollYByTab: {
        lineup:
          typeof p.scrollYByTab?.lineup === 'number' && p.scrollYByTab.lineup >= 0
            ? p.scrollYByTab.lineup
            : 0,
        archive:
          typeof p.scrollYByTab?.archive === 'number' && p.scrollYByTab.archive >= 0
            ? p.scrollYByTab.archive
            : 0,
      },
      lineup: {
        selectedId: typeof p.lineup?.selectedId === 'string' ? p.lineup.selectedId : null,
        playerSource:
          p.lineup?.playerSource === 'soundcloud' ||
          p.lineup?.playerSource === 'youtube' ||
          p.lineup?.playerSource === 'spotify'
            ? p.lineup.playerSource
            : null,
        search: typeof p.lineup?.search === 'string' ? p.lineup.search : '',
        statusFilter:
          p.lineup?.statusFilter === 'unheard' ||
          p.lineup?.statusFilter === 'must_see' ||
          p.lineup?.statusFilter === 'maybe' ||
          p.lineup?.statusFilter === 'known' ||
          p.lineup?.statusFilter === 'skip'
            ? p.lineup.statusFilter
            : 'all',
        tierFilter:
          p.lineup?.tierFilter === 'headliners' || p.lineup?.tierFilter === 'discover'
            ? p.lineup.tierFilter
            : 'all',
        genreFilter: typeof p.lineup?.genreFilter === 'string' ? p.lineup.genreFilter : 'all',
        countryFilter: typeof p.lineup?.countryFilter === 'string' ? p.lineup.countryFilter : 'all',
        balanceMixOnly: Boolean(p.lineup?.balanceMixOnly),
        sortMode:
          p.lineup?.sortMode === 'unheard_first' ||
          p.lineup?.sortMode === 'headliners_first' ||
          p.lineup?.sortMode === 'must_see_first' ||
          p.lineup?.sortMode === 'shuffle'
            ? p.lineup.sortMode
            : 'alpha',
        shuffleSeed: typeof p.lineup?.shuffleSeed === 'number' ? p.lineup.shuffleSeed : 1,
        showAdvancedFilters: Boolean(p.lineup?.showAdvancedFilters),
      },
      archive: {
        selectedSetId: typeof p.archive?.selectedSetId === 'string' ? p.archive.selectedSetId : '',
        yearFilter:
          p.archive?.yearFilter === 2026 || p.archive?.yearFilter === 2025
            ? p.archive.yearFilter
            : 'all',
        only2027: Boolean(p.archive?.only2027),
        onlyTracklist: Boolean(p.archive?.onlyTracklist),
        search: typeof p.archive?.search === 'string' ? p.archive.search : '',
        showScPlaylist: Boolean(p.archive?.showScPlaylist),
      },
      playback: {
        wasPlaying: Boolean(p.playback?.wasPlaying),
        updatedAt: typeof p.playback?.updatedAt === 'number' ? p.playback.updatedAt : 0,
        positions:
          p.playback?.positions && typeof p.playback.positions === 'object'
            ? p.playback.positions
            : {},
        order: Array.isArray(p.playback?.order) ? p.playback.order : [],
      },
    };
  } catch {
    return def;
  }
}

let cachedSession: SessionState = readFromStorage();
let flushTimer: number | null = null;
let dirty = false;

export function flushSessionToStorage(): void {
  if (flushTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!dirty || typeof window === 'undefined') return;
  dirty = false;
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(cachedSession));
  } catch {
    // ignore quota errors
  }
}

function scheduleFlush(immediate = false): void {
  dirty = true;
  if (typeof window === 'undefined') return;
  if (immediate) {
    flushSessionToStorage();
    return;
  }
  if (flushTimer === null) {
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      flushSessionToStorage();
    }, 1500);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSessionToStorage);
  window.addEventListener('beforeunload', flushSessionToStorage);
}

export function loadSessionState(): SessionState {
  return cachedSession;
}

export function shouldAutoResumeOnReload(): boolean {
  const { wasPlaying, updatedAt } = cachedSession.playback;
  if (!wasPlaying || !updatedAt) return false;
  return Date.now() - updatedAt < AUTO_RESUME_WINDOW_MS;
}

export function saveActiveTab(tab: 'lineup' | 'archive'): void {
  cachedSession = { ...cachedSession, activeTab: tab };
  scheduleFlush(true);
}

export function saveTabScrollY(tab: 'lineup' | 'archive', scrollY: number): void {
  const clamped = Math.max(0, Math.round(scrollY));
  if (cachedSession.scrollYByTab[tab] === clamped) return;
  cachedSession = {
    ...cachedSession,
    scrollYByTab: {
      ...cachedSession.scrollYByTab,
      [tab]: clamped,
    },
  };
  scheduleFlush(false);
}

export function saveLineupSession(patch: Partial<SessionState['lineup']>): void {
  cachedSession = {
    ...cachedSession,
    lineup: {
      ...cachedSession.lineup,
      ...patch,
    },
  };
  scheduleFlush(true);
}

export function saveArchiveSession(patch: Partial<SessionState['archive']>): void {
  cachedSession = {
    ...cachedSession,
    archive: {
      ...cachedSession.archive,
      ...patch,
    },
  };
  scheduleFlush(true);
}

export function getSavedMediaPosition(mediaKey: string | null | undefined): number {
  if (!mediaKey) return 0;
  const val = cachedSession.playback.positions[mediaKey];
  return typeof val === 'number' && isFinite(val) && val > 0 ? Math.floor(val) : 0;
}

export function saveMediaPosition(
  mediaKey: string,
  sec: number,
  isPlaying: boolean,
  explicitSeek = false
): void {
  if (!mediaKey) return;
  const cleanSec = Math.max(0, Math.floor(sec));

  // Do not overwrite a saved non-zero position with 0 unless user explicitly seeked to 0:00
  if (cleanSec === 0 && !explicitSeek && (cachedSession.playback.positions[mediaKey] || 0) > 0) {
    if (cachedSession.playback.wasPlaying !== isPlaying) {
      cachedSession = {
        ...cachedSession,
        playback: {
          ...cachedSession.playback,
          wasPlaying: isPlaying,
          updatedAt: Date.now(),
        },
      };
      scheduleFlush(false);
    }
    return;
  }

  const nextPositions = { ...cachedSession.playback.positions };
  let nextOrder = cachedSession.playback.order.filter((k) => k !== mediaKey);

  if (cleanSec === 0 && explicitSeek) {
    delete nextPositions[mediaKey];
  } else if (cleanSec > 0) {
    nextPositions[mediaKey] = cleanSec;
    nextOrder.push(mediaKey);
    if (nextOrder.length > MAX_SAVED_POSITIONS) {
      const evicted = nextOrder.slice(0, nextOrder.length - MAX_SAVED_POSITIONS);
      nextOrder = nextOrder.slice(nextOrder.length - MAX_SAVED_POSITIONS);
      evicted.forEach((k) => delete nextPositions[k]);
    }
  }

  cachedSession = {
    ...cachedSession,
    playback: {
      wasPlaying: isPlaying,
      updatedAt: Date.now(),
      positions: nextPositions,
      order: nextOrder,
    },
  };

  scheduleFlush(explicitSeek || !isPlaying);
}

export function savePlayingState(isPlaying: boolean): void {
  if (cachedSession.playback.wasPlaying === isPlaying && !isPlaying) return;
  cachedSession = {
    ...cachedSession,
    playback: {
      ...cachedSession.playback,
      wasPlaying: isPlaying,
      updatedAt: Date.now(),
    },
  };
  scheduleFlush(!isPlaying);
}
