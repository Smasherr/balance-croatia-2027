import React, { useState, useEffect, useMemo } from 'react';
import {
  ListMusic,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Clock,
  Play,
} from 'lucide-react';
import { TracklistData } from '../types';
import { TDict } from '../i18n';

interface TracklistPanelProps {
  tracklist?: TracklistData;
  searchQuery: string;
  t: TDict;
  defaultOpen?: boolean;
  activeSec?: number | null;
  onSeekSeconds?: (sec: number) => void;
  otherSourceHint?: { label: string; count: number; onSwitch: () => void } | null;
}

export const TracklistPanel: React.FC<TracklistPanelProps> = ({
  tracklist,
  searchQuery,
  t,
  defaultOpen = false,
  activeSec = null,
  onSeekSeconds,
  otherSourceHint = null,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOpen(defaultOpen);
    setCopied(false);
  }, [tracklist, defaultOpen]);

  const hasTimestamps = useMemo(
    () => Boolean(tracklist?.tracks.some((tr) => typeof tr.time === 'number')),
    [tracklist]
  );

  const rawText = useMemo(() => {
    if (!tracklist) return '';
    return tracklist.tracks
      .map((tr, idx) =>
        tr.timeLabel
          ? `${tr.timeLabel} ${tr.track}`
          : `${String(idx + 1).padStart(2, '0')}. ${tr.track}`
      )
      .join('\n');
  }, [tracklist]);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!rawText) return;
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = rawText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const cleanSearchQuery = useMemo(() => {
    return searchQuery
      .replace(/\s+by\s+Balance\s+Music$/i, '')
      .replace(/[:|()[\]]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }, [searchQuery]);

  const url1001 = `https://www.google.com/search?q=${encodeURIComponent(
    `site:1001tracklists.com ${cleanSearchQuery}`
  )}`;

  const sourceLabel = useMemo(() => {
    if (!tracklist) return '';
    switch (tracklist.source) {
      case 'youtube_chapters':
        return t.tlSrcChapters;
      case 'youtube_description':
        return t.tlSrcYtDesc;
      case 'youtube_comment':
        return t.tlSrcYtComment(tracklist.contributor);
      case 'soundcloud_description':
        return t.tlSrcScDesc;
      case 'balancemusic':
        return t.tlSrcBalance;
      case 'set79':
        return t.tlSrcSet79;
      case 'mixesdb':
        return t.tlSrcMixesDb;
    }
  }, [tracklist, t]);

  // Empty state: compact strip with 1001Tracklists search + optional hint if other tab has tracklist
  if (!tracklist || tracklist.tracks.length === 0) {
    return (
      <div className="rounded-xl border border-[#222b38] bg-[#141a22] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 text-[#7f8a9b]">
          <ListMusic className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span>{t.tlNotAvailable}</span>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          {otherSourceHint && (
            <button
              type="button"
              onClick={otherSourceHint.onSwitch}
              className="rounded-md bg-[#4fb8a9]/15 border border-[#4fb8a9]/35 px-2 py-0.5 text-[11px] font-semibold text-[#6ad6c6] hover:bg-[#4fb8a9]/25 transition-colors cursor-pointer"
            >
              {t.tlSwitchOther(otherSourceHint.label, otherSourceHint.count)}
            </button>
          )}
          <a
            href={url1001}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#9aa6b8] hover:text-[#ff9c6e] transition-colors font-medium"
          >
            {t.tlSearch1001} <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#263142] bg-[#131922] overflow-hidden">
      {/* Header / Toggle */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-white/[0.03] transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <ListMusic className="h-3.5 w-3.5 text-[#4fb8a9] shrink-0" />
          <span className="text-xs font-bold text-[#efe8dd]">{t.tlTitle}</span>
          <span className="rounded-md bg-[#1e2734] px-1.5 py-0.5 text-[10px] font-semibold text-[#9fb0c4]">
            {t.tlTracksCount(tracklist.tracks.length)}
          </span>
          {hasTimestamps && (
            <span
              className="hidden sm:inline-flex items-center gap-0.5 rounded-md bg-[#e57348]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#ff9c6e]"
              title={t.tlJumpHint}
            >
              <Clock className="h-2.5 w-2.5" />
              Cue
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
              copied
                ? 'bg-[#4fb8a9]/25 text-[#6ad6c6]'
                : 'bg-[#1d2532] text-[#b4bfce] hover:bg-[#283345] hover:text-white'
            }`}
          >
            {copied ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
            {copied ? t.tlCopied : t.tlCopyRaw}
          </button>
          {open ? (
            <ChevronUp className="h-4 w-4 text-[#8c96a6]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#8c96a6]" />
          )}
        </div>
      </div>

      {/* Expandable Track Rows */}
      {open && (
        <div className="border-t border-white/6">
          {hasTimestamps && onSeekSeconds && (
            <div className="px-3 py-1.5 bg-[#0f141c] border-b border-white/5 text-[10px] text-[#8390a3] flex items-center gap-1.5">
              <Play className="h-2.5 w-2.5 text-[#e57348]" />
              <span>{t.tlJumpHint}</span>
            </div>
          )}

          <ol className="max-h-64 overflow-y-auto divide-y divide-white/[0.04] px-1.5 py-1">
            {tracklist.tracks.map((tr, idx) => {
              const clickable = typeof tr.time === 'number' && Boolean(onSeekSeconds);
              const isCurrent =
                activeSec !== null &&
                typeof tr.time === 'number' &&
                activeSec >= tr.time &&
                (idx === tracklist.tracks.length - 1 ||
                  typeof tracklist.tracks[idx + 1]?.time !== 'number' ||
                  activeSec < (tracklist.tracks[idx + 1].time as number));

              return (
                <li key={`${idx}-${tr.time ?? 'n'}-${tr.track.slice(0, 16)}`}>
                  {clickable ? (
                    <button
                      type="button"
                      onClick={() => onSeekSeconds?.(tr.time as number)}
                      className={`group w-full flex items-baseline gap-2 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#e57348]/18 text-[#fff3ea]'
                          : 'hover:bg-white/[0.05] text-[#d5cdc0]'
                      }`}
                    >
                      <span
                        className={`shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded transition-colors ${
                          isCurrent
                            ? 'bg-[#e57348] text-[#0b0e12] font-bold'
                            : 'bg-[#1b232f] text-[#ff9c6e] group-hover:bg-[#e57348] group-hover:text-[#0b0e12]'
                        }`}
                      >
                        {tr.timeLabel}
                      </span>
                      <span className="text-[11px] leading-snug break-words min-w-0">
                        {tr.track}
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-baseline gap-2 px-2 py-1.5 text-[#d5cdc0]">
                      <span className="shrink-0 w-5 text-right font-mono text-[10px] text-[#6d798b]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[11px] leading-snug break-words min-w-0">
                        {tr.track}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Footer attribution + 1001Tracklists */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/6 bg-[#0f141c] px-3 py-1.5 text-[10px] text-[#7c8899]">
            <span className="truncate">
              {tracklist.sourceUrl ? (
                <a
                  href={tracklist.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#6ad6c6] hover:underline inline-flex items-center gap-0.5"
                >
                  {sourceLabel} <ExternalLink className="h-2.5 w-2.5" />
                </a>
              ) : (
                sourceLabel
              )}
            </span>
            <a
              href={url1001}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 inline-flex items-center gap-0.5 text-[#8f9cae] hover:text-[#ff9c6e] transition-colors"
            >
              1001Tracklists <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
