import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  RotateCw,
  ScrollText,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {ComicCatalogItem} from '../catalog/readingLibrary';

type ComicViewMode = 'page' | 'scroll';

interface ComicReaderModalProps {
  comic: ComicCatalogItem;
  initialPage: number;
  onProgress: (comicId: string, page: number, totalPages: number) => void;
  onOpenLegal: () => void;
  onClose: () => void;
}

export function ComicReaderModal({
  comic,
  initialPage,
  onProgress,
  onOpenLegal,
  onClose,
}: ComicReaderModalProps) {
  const totalPages = Math.max(1, comic.pageUrls.length);
  const [page, setPage] = useState(Math.max(1, Math.min(totalPages, initialPage)));
  const [mode, setMode] = useState<ComicViewMode>('page');
  const [zoom, setZoom] = useState(1);
  const [imgLoading, setImgLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [pageJumpInput, setPageJumpInput] = useState(
    String(Math.max(1, Math.min(totalPages, initialPage))),
  );
  const [turnDir, setTurnDir] = useState<'next' | 'prev' | null>(null);
  const [turnKey, setTurnKey] = useState(0);

  const pageAreaRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{x: number; y: number; t: number} | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const goToPage = useCallback(
    (target: number, dir?: 'next' | 'prev') => {
      const clamped = Math.max(1, Math.min(totalPages, Math.floor(target)));
      setPage(clamped);
      setPageJumpInput(String(clamped));
      setImgLoading(true);
      setImgError(false);
      setTurnDir(dir ?? null);
      setTurnKey((k) => k + 1);
      onProgress(comic.id, clamped, totalPages);
      if (pageAreaRef.current) pageAreaRef.current.scrollTop = 0;
    },
    [comic.id, onProgress, totalPages],
  );

  // Silent preload next page for snappy page turns
  useEffect(() => {
    if (mode !== 'page') return;
    const nextUrl = comic.pageUrls[page];
    if (nextUrl) {
      const img = new Image();
      img.src = nextUrl;
    }
  }, [comic.pageUrls, mode, page]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (mode === 'page' && (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ')) {
        if (page < totalPages) {
          e.preventDefault();
          goToPage(page + 1, 'next');
        }
      } else if (mode === 'page' && (e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        if (page > 1) {
          e.preventDefault();
          goToPage(page - 1, 'prev');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToPage, mode, onClose, page, totalPages]);

  const handleTapZone = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode !== 'page' || zoom > 1.05) return;
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (ratio < 0.28) {
      if (page > 1) goToPage(page - 1, 'prev');
    } else if (ratio > 0.72) {
      if (page < totalPages) goToPage(page + 1, 'next');
    } else {
      setChromeVisible((v) => !v);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (mode !== 'page' || zoom > 1.05 || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = {x: t.clientX, y: t.clientY, t: Date.now()};
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (mode !== 'page' || zoom > 1.05 || !touchStartRef.current) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Date.now() - start.t > 650 || Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0 && page < totalPages) goToPage(page + 1, 'next');
    else if (dx > 0 && page > 1) goToPage(page - 1, 'prev');
  };

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Math.min(totalPages, Math.floor(Number(pageJumpInput) || 1)));
    goToPage(num, num > page ? 'next' : 'prev');
  };

  const currentUrl = comic.pageUrls[page - 1] ?? comic.coverUrl;
  const pct = Math.round((page / totalPages) * 100);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex flex-col h-[100dvh] w-full bg-[#090B0F] text-[#F0F3F6]"
      role="dialog"
      aria-modal="true"
      aria-label={comic.title}
    >
      {/* Top Bar */}
      <header
        className={`shrink-0 bg-[#11151C]/95 border-b border-[#242B35] backdrop-blur-md transition-all duration-200 ${
          chromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none h-0 overflow-hidden border-b-0'
        }`}
        style={{paddingTop: 'env(safe-area-inset-top)'}}
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-[#0D1117] border border-[#2A323D] hover:bg-[#21262D] cursor-pointer shrink-0"
              aria-label="Close comic reader"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold truncate leading-tight">
                {comic.title}
              </h2>
              <div className="text-[11px] font-mono text-[#8B949E] truncate">
                {comic.author} · {comic.license} · Page {page}/{totalPages}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'page' ? 'scroll' : 'page'))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-bold cursor-pointer"
              title="Toggle Page vs Scroll mode"
            >
              {mode === 'page' ? (
                <>
                  <BookOpen className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span className="hidden sm:inline">Pages</span>
                </>
              ) : (
                <>
                  <ScrollText className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span className="hidden sm:inline">Scroll</span>
                </>
              )}
            </button>
            {mode === 'page' && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  className="p-2 rounded-lg bg-[#0D1117] border border-[#2A323D] cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                  className="p-2 rounded-lg bg-[#0D1117] border border-[#2A323D] cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <a
              href={comic.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex p-2 rounded-lg bg-[#0D1117] border border-[#2A323D] hover:bg-[#21262D]"
              title="Open original source"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
        <div className="h-[2px] w-full bg-black/30">
          <div
            className="h-full bg-[#FACC15] transition-all duration-200"
            style={{width: `${Math.max(1, pct)}%`}}
          />
        </div>
      </header>

      {/* Main Image Area */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {mode === 'page' && (
          <>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1, 'prev')}
              className="hidden md:flex items-center justify-center w-11 h-24 rounded-r-xl bg-[#11151C]/90 border border-l-0 border-[#2A323D] absolute left-0 top-1/2 -translate-y-1/2 z-10 opacity-60 hover:opacity-100 disabled:opacity-0 cursor-pointer"
              aria-label="Previous comic page"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => goToPage(page + 1, 'next')}
              className="hidden md:flex items-center justify-center w-11 h-24 rounded-l-xl bg-[#11151C]/90 border border-r-0 border-[#2A323D] absolute right-0 top-1/2 -translate-y-1/2 z-10 opacity-60 hover:opacity-100 disabled:opacity-0 cursor-pointer"
              aria-label="Next comic page"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {mode === 'page' ? (
          <div
            ref={pageAreaRef}
            onClick={handleTapZone}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="flex-1 overflow-auto flex flex-col items-center justify-start p-2 sm:p-4 cursor-pointer"
          >
            <div
              key={`${turnKey}-${page}-${retryToken}`}
              className={`relative flex items-center justify-center ${
                turnDir === 'next' ? 'animate-page-next' : turnDir === 'prev' ? 'animate-page-prev' : ''
              }`}
              style={{
                width: zoom > 1 ? `${Math.round(zoom * 100)}%` : '100%',
                maxWidth: zoom > 1 ? 'none' : '960px',
              }}
            >
              {imgLoading && !imgError && (
                <div className="py-28 flex flex-col items-center gap-3 text-xs text-[#9BA6B2]">
                  <Loader2 className="w-7 h-7 animate-spin text-[#FACC15]" />
                  <span>Loading comic page {page}...</span>
                </div>
              )}

              {imgError ? (
                <div className="my-16 p-6 rounded-xl bg-[#161B22] border border-[#2A323D] text-center space-y-3 max-w-sm">
                  <div className="text-sm font-bold text-[#F0F3F6]">
                    Page {page} didn’t load
                  </div>
                  <p className="text-xs text-[#8B949E]">
                    The archive server may be briefly busy. Tap Retry or view on the original source.
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setImgError(false);
                        setImgLoading(true);
                        setRetryToken((n) => n + 1);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A135] text-[#11151C] text-xs font-bold cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Retry
                    </button>
                    <a
                      href={comic.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#21262D] text-[#E6EDF3] text-xs font-semibold"
                    >
                      Source <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ) : (
                <img
                  src={`${currentUrl}${retryToken > 0 ? `&r=${retryToken}` : ''}`}
                  alt={`${comic.title} — Page ${page}`}
                  onLoad={() => setImgLoading(false)}
                  onError={() => {
                    setImgLoading(false);
                    setImgError(true);
                  }}
                  className={`rounded-lg shadow-2xl border border-[#242B35] max-w-full h-auto ${
                    imgLoading ? 'hidden' : 'block'
                  }`}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-2 sm:px-6 py-4">
            <div className="max-w-3xl mx-auto space-y-4">
              {comic.pageUrls.map((url, idx) => (
                <figure key={url} className="space-y-1.5">
                  <div className="text-center text-[10px] font-mono text-[#8B949E]">
                    Page {idx + 1} of {totalPages}
                  </div>
                  <img
                    src={url}
                    loading="lazy"
                    alt={`${comic.title} — Page ${idx + 1}`}
                    className="w-full h-auto rounded-lg border border-[#242B35] shadow-xl bg-[#161B22]"
                  />
                </figure>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls + Attribution Strip */}
      <footer
        className={`shrink-0 bg-[#11151C]/95 border-t border-[#242B35] backdrop-blur-md transition-all duration-200 ${
          chromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none h-0 overflow-hidden border-t-0'
        }`}
        style={{paddingBottom: 'env(safe-area-inset-bottom)'}}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-5 py-2 space-y-2">
          {mode === 'page' && (
            <>
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-mono text-[#8B949E] w-10">p. {page}</span>
                <input
                  type="range"
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={(e) => setPageJumpInput(e.target.value)}
                  onMouseUp={(e) => goToPage(Number((e.target as HTMLInputElement).value))}
                  onTouchEnd={(e) => goToPage(Number((e.target as HTMLInputElement).value))}
                  className="flex-1 accent-[#FACC15] cursor-pointer"
                  aria-label="Comic page scrubber"
                />
                <span className="text-[10px] font-mono text-[#8B949E] w-10 text-right">{pct}%</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1, 'prev')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] disabled:opacity-35 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </button>

                <form onSubmit={handleJump} className="flex items-center gap-1.5 text-xs font-mono text-[#9BA6B2]">
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={pageJumpInput}
                    onChange={(e) => setPageJumpInput(e.target.value)}
                    className="w-14 px-1.5 py-1 rounded bg-[#0D1117] border border-[#2A323D] text-center text-[#F0F3F6]"
                    aria-label="Jump to comic page"
                  />
                  <span>/ {totalPages}</span>
                  <button
                    type="submit"
                    className="px-2 py-1 rounded bg-[#21262D] text-[#E6EDF3] font-sans font-bold cursor-pointer"
                  >
                    Go
                  </button>
                </form>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => goToPage(page + 1, 'next')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] disabled:opacity-35 text-[#11151C] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {/* Required License Attribution */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8B949E] border-t border-[#242B35] pt-1.5">
            <span className="truncate">
              {comic.license === 'CC BY 4.0'
                ? `${comic.title} by ${comic.author} — Licensed under CC BY 4.0 (${comic.sourceName})`
                : `${comic.title} — ${comic.license} via ${comic.sourceName}`}
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <a
                href={comic.licenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#FACC15] hover:underline"
              >
                {comic.license}
              </a>
              <button
                type="button"
                onClick={onOpenLegal}
                className="inline-flex items-center gap-1 text-[#C9D1D9] hover:text-[#FACC15] cursor-pointer"
              >
                <ShieldCheck className="w-3 h-3" />
                Legal & Credits
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
