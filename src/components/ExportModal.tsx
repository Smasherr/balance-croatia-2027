import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Download, Upload, Trash2, Link2, Users } from 'lucide-react';
import { Artist, UserState } from '../types';
import { buildShareUrl } from '../utils/shareList';
import { Lang, TDict, translateCountry } from '../i18n';

interface ExportModalProps {
  artists: Artist[];
  lang: Lang;
  t: TDict;
  userState: UserState;
  onImport: (state: UserState) => void;
  onReset: () => void;
  onClose: () => void;
}

const NAME_STORAGE_KEY = 'balance_croatia_2027_username';

export const ExportModal: React.FC<ExportModalProps> = ({
  artists,
  lang,
  t,
  userState,
  onImport,
  onReset,
  onClose,
}) => {
  const [senderName, setSenderName] = useState(() => {
    try {
      return localStorage.getItem(NAME_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(NAME_STORAGE_KEY, senderName);
    } catch {
      // ignore
    }
  }, [senderName]);

  const mustSee = artists.filter((a) => userState.statuses[a.id] === 'must_see');
  const maybe = artists.filter((a) => userState.statuses[a.id] === 'maybe');
  const known = artists.filter((a) => userState.statuses[a.id] === 'known');
  const totalMarked = Object.keys(userState.statuses).length;

  const shareUrl = buildShareUrl(artists, userState.statuses, senderName);

  const buildShortlistText = () => {
    const lines: string[] = [t.shortlistHeader, ''];
    if (mustSee.length) {
      lines.push(`${t.shortlistMust} (${mustSee.length}):`);
      mustSee.forEach((a) => {
        const note = userState.notes[a.id]?.trim();
        lines.push(`• ${a.name} (${translateCountry(a.country, lang)})${note ? ` — ${note}` : ''}`);
      });
      lines.push('');
    }
    if (maybe.length) {
      lines.push(`${t.shortlistMaybe} (${maybe.length}):`);
      maybe.forEach((a) => {
        const note = userState.notes[a.id]?.trim();
        lines.push(`• ${a.name} (${translateCountry(a.country, lang)})${note ? ` — ${note}` : ''}`);
      });
      lines.push('');
    }
    if (known.length) {
      lines.push(`${t.shortlistKnown} (${known.length}):`);
      lines.push(known.map((a) => a.name).join(', '));
      lines.push('');
    }
    if (!mustSee.length && !maybe.length && !known.length) {
      lines.push(t.shortlistEmpty);
    } else {
      lines.push(`${t.shortlistCompareLink} ${shareUrl}`);
    }
    return lines.join('\n');
  };

  const shortlistText = buildShortlistText();

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(shortlistText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(userState, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'balance-croatia-2027-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !parsed.statuses) {
          throw new Error('Неверный формат файла');
        }
        onImport({
          statuses: parsed.statuses || {},
          notes: parsed.notes || {},
          listened: parsed.listened || {},
        });
        setImportError(null);
        onClose();
      } catch {
        setImportError(t.importError);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#2a3444] bg-[#12171e] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/8 pb-3">
          <div>
            <h3 className="font-display text-2xl font-bold text-[#f6f0e6]">
              {t.modalTitle}
            </h3>
            <p className="text-xs text-[#909aa8]">
              {t.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#909aa8] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Share Link with Friends */}
        <div className="mt-4 rounded-2xl border border-[#e57348]/35 bg-gradient-to-br from-[#1b191d] via-[#151b23] to-[#121820] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e57348]/20 text-[#ff9c6e]">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#f6f0e6]">
                {t.shareCardTitle}
              </h4>
              <p className="text-[11px] text-[#9aa4b3]">
                {t.shareCardDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={t.namePlaceholder}
              maxLength={32}
              className="flex-1 rounded-xl border border-[#2b3545] bg-[#0d1218] px-3 py-2 text-xs text-[#f4ede2] placeholder:text-[#657080] focus:border-[#e57348]/70 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={totalMarked === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#e57348] to-[#dc5e36] px-4 py-2 text-xs font-bold text-[#0b0e12] shadow-md shadow-[#e57348]/20 hover:brightness-110 disabled:opacity-40 cursor-pointer shrink-0"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedLink ? t.copiedLinkBtn : t.copyLinkBtn}
            </button>
          </div>

          {totalMarked === 0 ? (
            <p className="text-[11px] text-[#8d97a6]">
              {t.shareEmptyHint}
            </p>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-[#8d97a6] gap-2 flex-wrap">
              <span>
                {t.shareSummaryPrefix} <strong className="text-[#ff9c6e]">{mustSee.length} {t.statusMustSee}</strong>,{' '}
                <strong className="text-[#6ad6c6]">{maybe.length} {t.statusMaybe}</strong>,{' '}
                <strong className="text-[#8db9ff]">{known.length} {t.statusKnownShort}</strong>
              </span>
              <span className="text-[10px] text-[#6d7888]">{t.sharePhoneHint}</span>
            </div>
          )}
        </div>

        {/* Text Export */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-[#c5cdd8]">
              {t.textExportTitle}
            </span>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3647] bg-[#1a222d] px-3 py-1.5 text-xs font-semibold text-[#e6dfd3] hover:bg-[#242e3d] cursor-pointer"
            >
              {copiedText ? <Check className="h-3.5 w-3.5 text-[#4fb8a9]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedText ? t.copiedTextBtn : t.copyTextBtn}
            </button>
          </div>
          <textarea
            readOnly
            value={shortlistText}
            rows={7}
            className="w-full rounded-xl border border-[#26303f] bg-[#0c1016] p-3 font-mono text-xs text-[#dcd5c9] focus:outline-none"
          />
        </div>

        {/* Backup JSON & Reset */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/8 pt-4">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c3647] bg-[#1a222d] px-3 py-2 text-xs font-semibold text-[#dbe2ec] hover:bg-[#242e3d] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {t.backupDownload}
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c3647] bg-[#1a222d] px-3 py-2 text-xs font-semibold text-[#dbe2ec] hover:bg-[#242e3d] cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            {t.backupUpload}
            <input type="file" accept=".json" onChange={handleUploadJson} className="hidden" />
          </label>

          <div className="ml-auto">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#a07676] hover:bg-[#3a1f1f]/50 hover:text-[#f28b8b] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.resetAll}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setConfirmReset(false);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#b93c3c] px-3 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {t.resetConfirm}
              </button>
            )}
          </div>
        </div>

        {importError && <p className="mt-2 text-xs text-[#f28b8b]">{importError}</p>}
      </div>
    </div>
  );
};
