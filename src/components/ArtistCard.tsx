import React from 'react';
import {
  Play,
  Star,
  Heart,
  Check,
  X,
  Disc3,
  Crown,
  Headphones,
  MessageSquare,
  Flame,
} from 'lucide-react';
import { Artist, DiscoveryStatus } from '../types';
import { Lang, TDict, translateCountry } from '../i18n';

interface ArtistCardProps {
  artist: Artist;
  lang: Lang;
  t: TDict;
  status: DiscoveryStatus;
  friendName?: string;
  friendStatus?: DiscoveryStatus;
  isSelected: boolean;
  isPlaying: boolean;
  hasNote: boolean;
  isListened: boolean;
  onSelect: (artist: Artist) => void;
  onStatusChange: (artistId: string, status: DiscoveryStatus) => void;
}

export const ArtistCard: React.FC<ArtistCardProps> = ({
  artist,
  lang,
  t,
  status,
  friendName,
  friendStatus,
  isSelected,
  isPlaying,
  hasNote,
  isListened,
  onSelect,
  onStatusChange,
}) => {
  const toggleStatus = (e: React.MouseEvent, target: DiscoveryStatus) => {
    e.stopPropagation();
    onStatusChange(artist.id, status === target ? 'unheard' : target);
  };

  const borderStyle = isSelected
    ? 'border-[#e57348] ring-2 ring-[#e57348]/35 bg-[#171d25]'
    : status === 'must_see'
    ? 'border-[#e57348]/45 bg-[#151a21] hover:border-[#e57348]/75'
    : status === 'maybe'
    ? 'border-[#4fb8a9]/40 bg-[#141a20] hover:border-[#4fb8a9]/70'
    : status === 'known'
    ? 'border-[#4f87e8]/35 bg-[#131820] hover:border-[#4f87e8]/65'
    : status === 'skip'
    ? 'border-[#252a32] bg-[#101318]/70 opacity-65 hover:opacity-100'
    : 'border-[#222934] bg-[#13181f] hover:border-[#394556]';

  const mixLabel = artist.scIsCurated
    ? artist.scTitle
    : artist.ytTitle || artist.scTitle || 'Spotify Top Tracks';

  const isMutualMatch =
    (status === 'must_see' || status === 'maybe') &&
    (friendStatus === 'must_see' || friendStatus === 'maybe');

  return (
    <div
      onClick={() => onSelect(artist)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(artist);
        }
      }}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 cursor-pointer text-left ${borderStyle}`}
    >
      {/* Artwork / Portrait */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0e1218]">
        <img
          src={artist.photo}
          alt={artist.name}
          loading="lazy"
          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#13181f] via-[#13181f]/25 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-1.5">
          <div className="flex flex-wrap gap-1">
            {artist.isHeadliner && (
              <span
                title={t.legendBadge}
                className="inline-flex items-center gap-1 rounded-full bg-[#0b0e12]/80 backdrop-blur-md border border-[#f5c87a]/40 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#f5c87a]"
              >
                <Crown className="h-2.5 w-2.5" />
                {t.legendBadge}
              </span>
            )}
            {artist.hasBalanceMix && (
              <span
                title="Balance Mix"
                className="inline-flex items-center gap-1 rounded-full bg-[#0b0e12]/80 backdrop-blur-md border border-[#4fb8a9]/40 px-2 py-0.5 text-[10px] font-semibold text-[#6ad6c6]"
              >
                <Disc3 className="h-2.5 w-2.5" />
                Balance Mix
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {hasNote && (
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0b0e12]/80 text-[#f4ede2]/80 backdrop-blur-md border border-white/10"
              >
                <MessageSquare className="h-3 w-3" />
              </span>
            )}
            {isListened && status === 'unheard' && (
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0b0e12]/80 text-[#6ad6c6] backdrop-blur-md border border-[#4fb8a9]/30"
              >
                <Headphones className="h-3 w-3" />
              </span>
            )}
          </div>
        </div>

        {/* Center / Bottom-Right Play Button or Equalizer */}
        <div className="absolute bottom-2.5 right-2.5">
          {isSelected && isPlaying ? (
            <div className="flex h-10 w-10 items-center justify-center gap-0.5 rounded-full bg-[#e57348] text-[#0b0e12] shadow-lg shadow-[#e57348]/40">
              <span className="eq-bar h-3.5 w-1 rounded-full bg-[#0b0e12]" />
              <span className="eq-bar eq-bar-2 h-4 w-1 rounded-full bg-[#0b0e12]" />
              <span className="eq-bar eq-bar-3 h-3 w-1 rounded-full bg-[#0b0e12]" />
            </div>
          ) : (
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-full shadow-lg transition-all duration-200 ${
                isSelected
                  ? 'bg-[#e57348] text-[#0b0e12] scale-100'
                  : 'bg-[#0b0e12]/80 text-[#f4ede2] border border-white/15 backdrop-blur-md group-hover:bg-[#e57348] group-hover:text-[#0b0e12] group-hover:border-[#e57348] group-hover:scale-105'
              }`}
            >
              <Play className="h-4 w-4 fill-current translate-x-0.5" />
            </div>
          )}
        </div>

        {/* Country pill bottom-left */}
        <div className="absolute bottom-2.5 left-2.5">
          <span className="inline-block rounded-md bg-[#0b0e12]/75 backdrop-blur-sm px-2 py-0.5 text-[11px] font-medium text-[#d7cfc3]">
            {translateCountry(artist.country, lang)}
          </span>
        </div>
      </div>

      {/* Info Body */}
      <div className="flex flex-1 flex-col p-3.5 pt-2.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[16px] font-bold leading-snug text-[#f6f0e6] group-hover:text-[#ff9c6e] transition-colors line-clamp-1">
            {artist.name}
          </h3>
        </div>

        {/* Genre tags */}
        <div className="mt-1.5 flex flex-wrap gap-1">
          {artist.genres.slice(0, 2).map((g) => (
            <span
              key={g}
              className="rounded-md bg-[#1e2631] px-1.5 py-0.5 text-[10px] font-medium text-[#a9b3c1]"
            >
              {g}
            </span>
          ))}
        </div>

        {/* Curated mix snippet */}
        <p className="mt-2 line-clamp-1 text-[11px] text-[#8d96a3]" title={mixLabel || ''}>
          {mixLabel}
        </p>

        {/* Friend Comparison Badge */}
        {friendName && friendStatus && friendStatus !== 'unheard' && (
          <div className="mt-2">
            {isMutualMatch ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#e57348]/50 bg-[#e57348]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#ffb18d]">
                <Flame className="h-2.5 w-2.5" /> {t.cardMatchWith(friendName)}
              </span>
            ) : friendStatus === 'must_see' ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#f5c87a]/40 bg-[#f5c87a]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#f5c87a]">
                <Star className="h-2.5 w-2.5 fill-current" /> {friendName}: {t.statusMustSee}
              </span>
            ) : friendStatus === 'maybe' ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#4fb8a9]/40 bg-[#4fb8a9]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#6ad6c6]">
                <Heart className="h-2.5 w-2.5" /> {friendName}: {t.statusMaybe}
              </span>
            ) : friendStatus === 'known' ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#4f87e8]/35 bg-[#4f87e8]/12 px-1.5 py-0.5 text-[10px] font-medium text-[#8db9ff]">
                <Check className="h-2.5 w-2.5" /> {friendName}: {t.cardFriendKnows}
              </span>
            ) : null}
          </div>
        )}

        {/* Source indicators */}
        <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6e7785]">
          {artist.scUrl && (
            <span className={artist.scIsCurated ? 'text-[#e57348]/90' : 'text-[#8e96a3]'}>
              SC
            </span>
          )}
          {artist.ytId && <span className="text-[#ef6a6a]/90">YT</span>}
          {artist.spEmbed && <span className="text-[#4fd18b]/90">Spotify</span>}
        </div>

        {/* Quick 1-click status strip */}
        <div className="mt-auto pt-3 flex items-center gap-1 border-t border-white/5">
          <button
            type="button"
            onClick={(e) => toggleStatus(e, 'must_see')}
            title={`${t.statusMustSee} ★ (1)`}
            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
              status === 'must_see'
                ? 'bg-[#e57348] text-[#0b0e12]'
                : 'bg-[#1b212a] text-[#a7b0bd] hover:bg-[#e57348]/20 hover:text-[#ff9c6e]'
            }`}
          >
            <Star className={`h-3 w-3 ${status === 'must_see' ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">{t.cardMust}</span>
          </button>

          <button
            type="button"
            onClick={(e) => toggleStatus(e, 'maybe')}
            title={`${t.statusMaybe} (2)`}
            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
              status === 'maybe'
                ? 'bg-[#4fb8a9] text-[#0b0e12]'
                : 'bg-[#1b212a] text-[#a7b0bd] hover:bg-[#4fb8a9]/20 hover:text-[#6ad6c6]'
            }`}
          >
            <Heart className={`h-3 w-3 ${status === 'maybe' ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={(e) => toggleStatus(e, 'known')}
            title={`${t.statusKnown} (3)`}
            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
              status === 'known'
                ? 'bg-[#4f87e8] text-[#0b0e12]'
                : 'bg-[#1b212a] text-[#a7b0bd] hover:bg-[#4f87e8]/20 hover:text-[#8db9ff]'
            }`}
          >
            <Check className="h-3 w-3" />
            <span className="hidden sm:inline">{t.cardKnow}</span>
          </button>

          <button
            type="button"
            onClick={(e) => toggleStatus(e, 'skip')}
            title={`${t.statusSkip} (4)`}
            className={`inline-flex items-center justify-center rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
              status === 'skip'
                ? 'bg-[#3d424b] text-[#f4ede2]'
                : 'bg-[#1b212a] text-[#7c8594] hover:bg-[#2a303a] hover:text-[#c7ccd4]'
            }`}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
