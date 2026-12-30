export type DiscoveryStatus = 'unheard' | 'must_see' | 'maybe' | 'known' | 'skip';

export type PlayerSource = 'soundcloud' | 'youtube' | 'spotify';

export interface ArtistLinks {
  spotify?: string;
  soundcloud?: string;
  appleMusic?: string;
  youtube?: string;
  instagram?: string;
  facebook?: string;
  beatport?: string;
  ra?: string;
}

export interface Artist {
  id: string;
  name: string;
  photo: string;
  officialUrl: string;
  country: string;
  genres: string[];
  labels: string[];
  isHeadliner: boolean;
  hasBalanceMix: boolean;
  tagline: string;
  bio: string;
  defaultSource: PlayerSource;
  scUrl: string | null;
  scIsCurated: boolean;
  scTitle: string | null;
  scTrackUrl: string | null;
  ytId: string | null;
  ytStart: number;
  ytTitle: string | null;
  spEmbed: string | null;
  links: ArtistLinks;
}

export interface UserState {
  statuses: Record<string, DiscoveryStatus>;
  notes: Record<string, string>;
  listened: Record<string, boolean>;
}

export interface ArchiveSet {
  id: string;
  year: 2025 | 2026;
  ytId: string;
  artistName: string;
  title: string;
  duration: string;
  thumbnail: string;
  artistPhoto: string | null;
  in2027: boolean;
  matched2027: { id: string; name: string }[];
  channel?: string;
}

export interface TracklistItem {
  time?: number;
  timeLabel?: string;
  track: string;
}

export type TracklistSource =
  | 'youtube_chapters'
  | 'youtube_description'
  | 'youtube_comment'
  | 'soundcloud_description'
  | 'balancemusic'
  | '1001tracklists'
  | 'set79'
  | 'mixesdb';

export interface TracklistData {
  source: TracklistSource;
  contributor?: string;
  sourceUrl?: string;
  tracks: TracklistItem[];
}

export interface TracklistsBundle {
  youtube: Record<string, TracklistData>;
  soundcloud: Record<string, TracklistData>;
}

export const STATUS_META: Record<
  DiscoveryStatus,
  { label: string; short: string; color: string; bg: string; border: string }
> = {
  unheard: {
    label: 'Не слушал',
    short: 'Новый',
    color: 'text-[#b7afa3]',
    bg: 'bg-[#1c222a]',
    border: 'border-[#2c3440]',
  },
  must_see: {
    label: 'Must-See',
    short: 'Must-See',
    color: 'text-[#ff9c6e]',
    bg: 'bg-[#e57348]/20',
    border: 'border-[#e57348]/50',
  },
  maybe: {
    label: 'Интересно',
    short: 'Интересно',
    color: 'text-[#6ad6c6]',
    bg: 'bg-[#4fb8a9]/20',
    border: 'border-[#4fb8a9]/50',
  },
  known: {
    label: 'Уже знаю',
    short: 'Знаю',
    color: 'text-[#8db9ff]',
    bg: 'bg-[#4f87e8]/20',
    border: 'border-[#4f87e8]/45',
  },
  skip: {
    label: 'Не моё',
    short: 'Мимо',
    color: 'text-[#8a8884]',
    bg: 'bg-[#2a2b2e]/70',
    border: 'border-[#3d3f44]',
  },
};
