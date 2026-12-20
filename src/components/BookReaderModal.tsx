import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  List,
  Loader2,
  Minus,
  Plus,
  RotateCw,
  ScrollText,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';

export type ReaderPaperTheme = 'dark' | 'sepia' | 'cream' | 'light';
export type ReaderViewMode = 'page' | 'scroll';
export type ReaderFontFamily = 'serif' | 'sans';

export interface ReaderPrefs {
  fontSize: number;
  paper: ReaderPaperTheme;
  mode: ReaderViewMode;
  fontFamily: ReaderFontFamily;
  lineHeight: number;
}

export interface BookTocEntry {
  title: string;
  page: number;
}

export interface BookPageChunk {
  page: number;
  text: string;
}

export interface BookReaderTarget {
  gutenbergId: number;
  title: string;
  author: string;
  initialPage: number;
  fallbackExcerpt?: string;
}

interface BookReaderModalProps {
  book: BookReaderTarget;
  saved: boolean;
  prefs: ReaderPrefs;
  onUpdatePrefs: (patch: Partial<ReaderPrefs>) => void;
  onToggleSave: (gutenbergId: number) => void;
  onProgress: (entry: {
    gutenbergId: number;
    title: string;
    author: string;
    page: number;
    totalPages: number;
  }) => void;
  onClose: () => void;
}

const PAPER_STYLES: Record<
  ReaderPaperTheme,
  {surface: string; page: string; chrome: string; muted: string; divider: string; swatch: string}
> = {
  dark: {
    surface: 'bg-[#0B0E13] text-[#E6EDF3]',
    page: 'bg-[#12161E] text-[#EAECEF] border-[#262D38]',
    chrome: 'bg-[#12161E]/95 border-[#262D38] text-[#E6EDF3]',
    muted: 'text-[#8B949E]',
    divider: 'border-[#262D38]',
    swatch: 'bg-[#12161E] border-[#4B5563]',
  },
  sepia: {
    surface: 'bg-[#E9DEC5] text-[#2C2214]',
    page: 'bg-[#F6EFE0] text-[#2B2113] border-[#D7C6A2]',
    chrome: 'bg-[#EFE5CE]/95 border-[#D3C099] text-[#2B2113]',
    muted: 'text-[#6E5C42]',
    divider: 'border-[#D7C6A2]',
    swatch: 'bg-[#F6EFE0] border-[#BFA87E]',
  },
  cream: {
    surface: 'bg-[#EFECE4] text-[#201E1A]',
    page: 'bg-[#FBF9F4] text-[#1D1B17] border-[#DED9CD]',
    chrome: 'bg-[#F5F2EB]/95 border-[#DBD5C8] text-[#1D1B17]',
    muted: 'text-[#6B665D]',
    divider: 'border-[#E0DBD0]',
    swatch: 'bg-[#FBF9F4] border-[#C9C2B3]',
  },
  light: {
    surface: 'bg-[#ECEEF2] text-[#111827]',
    page: 'bg-[#FFFFFF] text-[#111827] border-[#D8DCE3]',
    chrome: 'bg-[#FFFFFF]/95 border-[#DCE0E6] text-[#111827]',
    muted: 'text-[#5A6472]',
    divider: 'border-[#E5E7EB]',
    swatch: 'bg-[#FFFFFF] border-[#9CA3AF]',
  },
};

function renderFormattedText(text: string) {
  const blocks = text.split(/\n{2,}/);
  return blocks.map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return null;

    const lines = trimmed.split('\n');
    const isHeading =
      lines.length === 1 &&
      trimmed.length <= 72 &&
      (/^(CHAPTER|BOOK|SURAH|SURA|CANTO|PART|ACT|PSALM|PROVERB|THE OLD TESTAMENT|THE NEW TESTAMENT|THE FIRST BOOK|THE SECOND BOOK|THE THIRD BOOK|THE FOURTH BOOK|THE FIFTH BOOK|THE GOSPEL|THE BOOK|THE ACTS|THE EPISTLE|[IVXLC]+\.)\b/i.test(
        trimmed,
      ) ||
        /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)$/i.test(
          trimmed,
        ));

    if (isHeading) {
      return (
        <h3
          key={idx}
          className="font-display font-extrabold tracking-tight text-center text-[1.18em] mt-5 mb-3 opacity-95"
        >
          {trimmed}
        </h3>
      );
    }

    if (lines.length > 1) {
      return (
        <div key={idx} className="mb-4 space-y-1.5">
          {lines.map((line, lIdx) => {
            const verseMatch = line.match(/^(\d+:\d+)\s+(.*)$/);
            if (verseMatch) {
              return (
                <p key={lIdx} className="m-0">
                  <sup className="font-mono text-[0.68em] font-bold opacity-60 mr-1.5">
                    {verseMatch[1]}
                  </sup>
                  {verseMatch[2]}
                </p>
              );
            }
            return (
              <p key={lIdx} className="m-0">
                {line}
              </p>
            );
          })}
        </div>
      );
    }

    const singleVerse = trimmed.match(/^(\d+:\d+)\s+(.*)$/);
    if (singleVerse) {
      return (
        <p key={idx} className="mb-3">
          <sup className="font-mono text-[0.68em] font-bold opacity-60 mr-1.5">
            {singleVerse[1]}
          </sup>
          {singleVerse[2]}
        </p>
      );
    }

    return (
      <p key={idx} className="mb-4 text-left sm:text-justify">
        {trimmed}
      </p>
    );
  });
}

export function BookReaderModal({
  book,
  saved,
  prefs,
  onUpdatePrefs,
  onToggleSave,
  onProgress,
  onClose,
}: BookReaderModalProps) {
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [page, setPage] = useState(Math.max(1, book.initialPage));
  const [totalPages, setTotalPages] = useState(1);
  const [sourceUrl, setSourceUrl] = useState(`https://www.gutenberg.org/ebooks/${book.gutenbergId}`);
  const [toc, setToc] = useState<BookTocEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageText, setPageText] = useState(book.fallbackExcerpt ?? '');
  const [scrollChunks, setScrollChunks] = useState<BookPageChunk[]>([]);
  const [turnDir, setTurnDir] = useState<'next' | 'prev' | null>(null);
  const [turnKey, setTurnKey] = useState(0);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [tocQuery, setTocQuery] = useState('');
  const [pageJumpInput, setPageJumpInput] = useState(String(Math.max(1, book.initialPage)));
  const [hintShown, setHintShown] = useState(true);

  const pageCacheRef = useRef<Map<number, string>>(new Map());
  const reqIdRef = useRef(0);
  const tocLoadedRef = useRef(false);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const pageTurnAreaRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{x: number; y: number; t: number} | null>(null);
  const isFetchingMoreRef = useRef(false);

  const theme = PAPER_STYLES[prefs.paper] ?? PAPER_STYLES.dark;

  // Hide tap hint smoothly after a few seconds
  useEffect(() => {
    const id = window.setTimeout(() => setHintShown(false), 3600);
    return () => window.clearTimeout(id);
  }, []);

  // Lock background page scroll while modal is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const reportProgress = useCallback(
    (resolvedPage: number, resolvedTotal: number, resolvedTitle: string, resolvedAuthor: string) => {
      onProgress({
        gutenbergId: book.gutenbergId,
        title: resolvedTitle,
        author: resolvedAuthor,
        page: resolvedPage,
        totalPages: resolvedTotal,
      });
    },
    [book.gutenbergId, onProgress],
  );

  const fetchPages = useCallback(
    async (targetPage: number, count: number, wantToc: boolean) => {
      const qs = new URLSearchParams({
        id: String(book.gutenbergId),
        page: String(targetPage),
        count: String(count),
        ...(wantToc ? {toc: '1'} : {}),
      });
      const res = await fetch(`/api/books/read?${qs.toString()}`);
      const data = (await res.json()) as {
        title?: string;
        author?: string;
        page?: number;
        totalPages?: number;
        text?: string;
        pages?: BookPageChunk[];
        toc?: BookTocEntry[];
        sourceUrl?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? 'Full edition temporarily unavailable. Tap Retry or open on Project Gutenberg.');
      }
      const chunks: BookPageChunk[] =
        Array.isArray(data.pages) && data.pages.length > 0
          ? data.pages
          : data.text
            ? [{page: data.page ?? targetPage, text: data.text}]
            : [];
      for (const ch of chunks) {
        pageCacheRef.current.set(ch.page, ch.text);
      }
      return {data, chunks};
    },
    [book.gutenbergId],
  );

  // Silent prefetch helper for instant page flips
  const prefetchAdjacent = useCallback(
    (currentPage: number, maxPages: number) => {
      const targets = [currentPage + 1, currentPage + 2, currentPage - 1].filter(
        (p) => p >= 1 && p <= maxPages && !pageCacheRef.current.has(p),
      );
      if (targets.length === 0) return;
      const start = targets[0];
      void fetchPages(start, start === currentPage + 1 ? 2 : 1, false).catch(() => {
        // Ignore silent prefetch errors
      });
    },
    [fetchPages],
  );

  const goToPage = useCallback(
    async (targetPage: number, direction?: 'next' | 'prev') => {
      const clamped = Math.max(1, Math.min(totalPages > 1 ? totalPages : 99999, Math.floor(targetPage)));
      setError(null);
      setPageJumpInput(String(clamped));

      if (prefs.mode === 'page') {
        const cached = pageCacheRef.current.get(clamped);
        if (cached && tocLoadedRef.current) {
          setPage(clamped);
          setPageText(cached);
          setTurnDir(direction ?? null);
          setTurnKey((k) => k + 1);
          setLoading(false);
          if (pageTurnAreaRef.current) pageTurnAreaRef.current.scrollTop = 0;
          reportProgress(clamped, totalPages, title, author);
          prefetchAdjacent(clamped, totalPages);
          return;
        }
      }

      const reqId = ++reqIdRef.current;
      const needToc = !tocLoadedRef.current;
      const batchCount = prefs.mode === 'scroll' ? 3 : 1;

      if (!pageCacheRef.current.has(clamped) || prefs.mode === 'scroll') {
        setLoading(true);
      }

      try {
        const {data, chunks} = await fetchPages(clamped, batchCount, needToc);
        if (reqId !== reqIdRef.current) return;

        const resolvedTitle = data.title ?? title;
        const resolvedAuthor = data.author ?? author;
        const resolvedTotal = Math.max(1, data.totalPages ?? 1);
        const resolvedPage = data.page ?? clamped;

        setTitle(resolvedTitle);
        setAuthor(resolvedAuthor);
        setTotalPages(resolvedTotal);
        setPage(resolvedPage);
        setPageJumpInput(String(resolvedPage));
        if (data.sourceUrl) setSourceUrl(data.sourceUrl);
        if (needToc) {
          tocLoadedRef.current = true;
          if (Array.isArray(data.toc)) setToc(data.toc);
        }

        if (prefs.mode === 'scroll') {
          setScrollChunks(chunks);
          if (scrollAreaRef.current) scrollAreaRef.current.scrollTop = 0;
        } else {
          setPageText(chunks[0]?.text ?? '');
          setTurnDir(direction ?? null);
          setTurnKey((k) => k + 1);
          if (pageTurnAreaRef.current) pageTurnAreaRef.current.scrollTop = 0;
          prefetchAdjacent(resolvedPage, resolvedTotal);
        }

        setLoading(false);
        setError(null);
        reportProgress(resolvedPage, resolvedTotal, resolvedTitle, resolvedAuthor);
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        setLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Connection interrupted while loading this book. Tap Retry or open on Project Gutenberg.',
        );
      }
    },
    [author, fetchPages, prefetchAdjacent, prefs.mode, reportProgress, title, totalPages],
  );

  // Initial load on mount
  useEffect(() => {
    pageCacheRef.current.clear();
    tocLoadedRef.current = false;
    setScrollChunks([]);
    void goToPage(Math.max(1, book.initialPage));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.gutenbergId]);

  // Reload cleanly when switching between Page Turn and Continuous Scroll mode
  const prevModeRef = useRef(prefs.mode);
  useEffect(() => {
    if (prevModeRef.current === prefs.mode) return;
    prevModeRef.current = prefs.mode;
    if (prefs.mode === 'scroll') {
      const cached: BookPageChunk[] = [];
      for (let p = page; p <= Math.min(totalPages, page + 2); p += 1) {
        const text = pageCacheRef.current.get(p);
        if (text) cached.push({page: p, text});
      }
      if (cached.length >= 2 || (cached.length === 1 && page === totalPages)) {
        setScrollChunks(cached);
        if (scrollAreaRef.current) scrollAreaRef.current.scrollTop = 0;
      } else {
        void goToPage(page);
      }
    } else {
      const text = pageCacheRef.current.get(page);
      if (text) {
        setPageText(text);
        if (pageTurnAreaRef.current) pageTurnAreaRef.current.scrollTop = 0;
        prefetchAdjacent(page, totalPages);
      } else {
        void goToPage(page);
      }
    }
  }, [goToPage, page, prefetchAdjacent, prefs.mode, totalPages]);

  const loadMoreScrollPages = useCallback(async () => {
    if (isFetchingMoreRef.current || loading || prefs.mode !== 'scroll') return;
    const lastLoaded = scrollChunks[scrollChunks.length - 1]?.page ?? page;
    if (lastLoaded >= totalPages) return;

    isFetchingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const {chunks} = await fetchPages(lastLoaded + 1, 3, false);
      if (chunks.length > 0) {
        setScrollChunks((prev) => {
          const seen = new Set(prev.map((c) => c.page));
          const merged = [...prev];
          for (const ch of chunks) {
            if (!seen.has(ch.page)) {
              seen.add(ch.page);
              merged.push(ch);
            }
          }
          return merged.sort((a, b) => a.page - b.page);
        });
      }
    } catch {
      // User can tap Load Next Pages button manually
    } finally {
      isFetchingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [fetchPages, loading, page, prefs.mode, scrollChunks, totalPages]);

  // Continuous scroll listener: auto-append pages & update bookmark
  const handleContinuousScroll = () => {
    const el = scrollAreaRef.current;
    if (!el) return;

    if (el.scrollHeight - el.scrollTop - el.clientHeight < 650) {
      void loadMoreScrollPages();
    }

    const markers = el.querySelectorAll<HTMLElement>('[data-reader-page]');
    const viewportMid = el.getBoundingClientRect().top + 140;
    let currentVisible = page;
    for (let i = 0; i < markers.length; i += 1) {
      const rect = markers[i].getBoundingClientRect();
      if (rect.top <= viewportMid) {
        currentVisible = Number(markers[i].dataset.readerPage) || currentVisible;
      } else {
        break;
      }
    }
    if (currentVisible !== page) {
      setPage(currentVisible);
      setPageJumpInput(String(currentVisible));
      reportProgress(currentVisible, totalPages, title, author);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (showToc) {
          setShowToc(false);
        } else if (showSettings) {
          setShowSettings(false);
        } else {
          onClose();
        }
        return;
      }
      if (prefs.mode !== 'page' || loading) return;
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (page > 1) {
          e.preventDefault();
          void goToPage(page - 1, 'prev');
        }
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        if (page < totalPages) {
          e.preventDefault();
          void goToPage(page + 1, 'next');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToPage, loading, onClose, page, prefs.mode, showSettings, showToc, totalPages]);

  // Tap zones in Page Turn mode (left third = prev, right third = next, center = toggle toolbar)
  const handlePageAreaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefs.mode !== 'page' || loading) return;
    // Don't hijack link clicks or text selection drags
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
    const sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / Math.max(1, rect.width);

    if (xRatio < 0.28) {
      if (page > 1) void goToPage(page - 1, 'prev');
    } else if (xRatio > 0.72) {
      if (page < totalPages) void goToPage(page + 1, 'next');
    } else {
      setChromeVisible((v) => !v);
      setShowSettings(false);
    }
  };

  // Swipe gestures on touch devices
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (prefs.mode !== 'page' || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = {x: t.clientX, y: t.clientY, t: Date.now()};
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (prefs.mode !== 'page' || !touchStartRef.current || loading) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const dt = Date.now() - start.t;
    if (dt > 650 || Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0 && page < totalPages) {
      void goToPage(page + 1, 'next');
    } else if (dx > 0 && page > 1) {
      void goToPage(page - 1, 'prev');
    }
  };

  const filteredToc = useMemo(() => {
    const q = tocQuery.trim().toLowerCase();
    if (!q) return toc;
    return toc.filter((item) => item.title.toLowerCase().includes(q));
  }, [toc, tocQuery]);

  const percent = Math.round((page / Math.max(1, totalPages)) * 100);
  const fontClass = prefs.fontFamily === 'sans' ? 'font-sans' : 'font-serif';

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Math.min(totalPages, Math.floor(Number(pageJumpInput) || 1)));
    void goToPage(num, num > page ? 'next' : 'prev');
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[9999] flex flex-col h-[100dvh] w-full ${theme.surface} select-text`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Top Toolbar */}
      <header
        className={`shrink-0 border-b backdrop-blur-md transition-all duration-200 ${theme.chrome} ${
          chromeVisible || showToc || showSettings ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full pointer-events-none h-0 overflow-hidden border-b-0'
        }`}
        style={{paddingTop: 'env(safe-area-inset-top)'}}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className={`p-2 rounded-lg border ${theme.divider} hover:opacity-80 cursor-pointer shrink-0`}
              aria-label="Back to library"
              title="Close reader (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold truncate leading-tight">
                {title}
              </h2>
              <div className={`text-[11px] font-mono truncate ${theme.muted}`}>
                {author} · Page {page}/{totalPages} ({percent}%)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mode Switch: Page Turn vs Scroll */}
            <button
              type="button"
              onClick={() => onUpdatePrefs({mode: prefs.mode === 'page' ? 'scroll' : 'page'})}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${theme.divider}`}
              title={prefs.mode === 'page' ? 'Switch to continuous scroll' : 'Switch to page-turn mode'}
            >
              {prefs.mode === 'page' ? (
                <>
                  <BookOpen className="w-3.5 h-3.5 text-[#D4A135]" />
                  <span className="hidden sm:inline">Pages</span>
                </>
              ) : (
                <>
                  <ScrollText className="w-3.5 h-3.5 text-[#D4A135]" />
                  <span className="hidden sm:inline">Scroll</span>
                </>
              )}
            </button>

            {/* Table of Contents */}
            <button
              type="button"
              onClick={() => {
                setShowToc((v) => !v);
                setShowSettings(false);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                showToc ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]' : theme.divider
              }`}
              aria-label="Chapters & contents"
              title="Chapters / Table of Contents"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Chapters</span>
            </button>

            {/* Display Settings */}
            <button
              type="button"
              onClick={() => {
                setShowSettings((v) => !v);
                setShowToc(false);
              }}
              className={`p-2 rounded-lg border cursor-pointer ${
                showSettings ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]' : theme.divider
              }`}
              aria-label="Reader appearance"
              title="Paper & text settings"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {/* Bookmark */}
            <button
              type="button"
              onClick={() => onToggleSave(book.gutenbergId)}
              className={`p-2 rounded-lg border cursor-pointer ${theme.divider}`}
              aria-label={saved ? 'Remove bookmark' : 'Save book'}
            >
              {saved ? (
                <BookmarkCheck className="w-4 h-4 text-[#D4A135]" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
            </button>

            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`hidden sm:inline-flex items-center gap-1 p-2 rounded-lg border ${theme.divider} hover:opacity-80`}
              title="Open on Project Gutenberg"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Progress hairline */}
        <div className="h-[2px] w-full bg-black/15">
          <div
            className="h-full bg-[#D4A135] transition-all duration-300"
            style={{width: `${Math.max(1, percent)}%`}}
          />
        </div>

        {/* Appearance Popover Bar */}
        {showSettings && (
          <div className={`border-t ${theme.divider} px-4 py-3`}>
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className={`font-semibold ${theme.muted}`}>Paper</span>
                {(['dark', 'sepia', 'cream', 'light'] as ReaderPaperTheme[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onUpdatePrefs({paper: p})}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border capitalize font-bold cursor-pointer ${
                      prefs.paper === p
                        ? 'border-[#D4A135] ring-2 ring-[#D4A135]/40'
                        : theme.divider
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full border ${PAPER_STYLES[p].swatch}`} />
                    {p}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className={`font-semibold ${theme.muted}`}>Font</span>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({fontFamily: 'serif'})}
                  className={`px-2.5 py-1 rounded-md border font-serif font-bold cursor-pointer ${
                    prefs.fontFamily === 'serif'
                      ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                      : theme.divider
                  }`}
                >
                  Serif
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({fontFamily: 'sans'})}
                  className={`px-2.5 py-1 rounded-md border font-sans font-bold cursor-pointer ${
                    prefs.fontFamily === 'sans'
                      ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                      : theme.divider
                  }`}
                >
                  Sans
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className={`font-semibold mr-1 ${theme.muted}`}>Size</span>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({fontSize: Math.max(13, prefs.fontSize - 1)})}
                  className={`p-1.5 rounded border cursor-pointer ${theme.divider}`}
                  aria-label="Smaller text"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono w-10 text-center font-bold">{prefs.fontSize}px</span>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({fontSize: Math.min(26, prefs.fontSize + 1)})}
                  className={`p-1.5 rounded border cursor-pointer ${theme.divider}`}
                  aria-label="Larger text"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className={`font-semibold mr-1 ${theme.muted}`}>Spacing</span>
                {[
                  {val: 1.55, label: 'Tight'},
                  {val: 1.8, label: 'Normal'},
                  {val: 2.05, label: 'Wide'},
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => onUpdatePrefs({lineHeight: opt.val})}
                    className={`px-2 py-1 rounded-md border font-bold cursor-pointer ${
                      Math.abs(prefs.lineHeight - opt.val) < 0.05
                        ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                        : theme.divider
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Reading Viewport */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Table of Contents Slide-In Drawer */}
        {showToc && (
          <div className="absolute inset-0 z-30 flex">
            <aside className={`w-80 max-w-[85vw] h-full border-r shadow-2xl flex flex-col ${theme.chrome}`}>
              <div className={`px-4 py-3 border-b ${theme.divider} flex items-center justify-between gap-2`}>
                <div className="font-display font-extrabold text-sm">
                  Chapters & Books ({toc.length})
                </div>
                <button
                  type="button"
                  onClick={() => setShowToc(false)}
                  className="p-1.5 rounded hover:opacity-70 cursor-pointer"
                  aria-label="Close chapters"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className={`p-3 border-b ${theme.divider}`}>
                <div className="relative">
                  <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${theme.muted}`} />
                  <input
                    type="text"
                    value={tocQuery}
                    onChange={(e) => setTocQuery(e.target.value)}
                    placeholder="Find chapter or book..."
                    className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs bg-transparent ${theme.divider}`}
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowToc(false);
                    void goToPage(1, 'prev');
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs font-semibold hover:bg-[#D4A135]/15 cursor-pointer ${
                    page === 1 ? 'bg-[#D4A135]/20 text-[#D4A135]' : ''
                  }`}
                >
                  <span>Beginning / Cover</span>
                  <span className={`font-mono text-[10px] ${theme.muted}`}>p. 1</span>
                </button>
                {filteredToc.length === 0 ? (
                  <p className={`text-xs p-3 ${theme.muted}`}>
                    {toc.length === 0
                      ? 'No chapter markers detected in this edition. Use the page slider below to jump anywhere.'
                      : `No chapters matching "${tocQuery}".`}
                  </p>
                ) : (
                  filteredToc.map((entry, idx) => (
                    <button
                      key={`${entry.title}-${idx}`}
                      type="button"
                      onClick={() => {
                        setShowToc(false);
                        void goToPage(entry.page, entry.page >= page ? 'next' : 'prev');
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs hover:bg-[#D4A135]/15 cursor-pointer ${
                        page >= entry.page &&
                        (idx === filteredToc.length - 1 || page < filteredToc[idx + 1].page)
                          ? 'bg-[#D4A135]/20 font-bold text-[#D4A135]'
                          : ''
                      }`}
                    >
                      <span className="truncate">{entry.title}</span>
                      <span className={`font-mono text-[10px] shrink-0 ${theme.muted}`}>
                        p. {entry.page}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </aside>
            <button
              type="button"
              className="flex-1 bg-black/45 cursor-pointer"
              aria-label="Close chapters overlay"
              onClick={() => setShowToc(false)}
            />
          </div>
        )}

        {/* Side Floating Page Arrows (PC / Tablet) */}
        {prefs.mode === 'page' && !loading && (
          <>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => void goToPage(page - 1, 'prev')}
              className={`hidden md:flex items-center justify-center w-11 h-24 rounded-r-xl border border-l-0 absolute left-0 top-1/2 -translate-y-1/2 z-10 opacity-45 hover:opacity-100 disabled:opacity-0 transition-opacity cursor-pointer ${theme.chrome}`}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => void goToPage(page + 1, 'next')}
              className={`hidden md:flex items-center justify-center w-11 h-24 rounded-l-xl border border-r-0 absolute right-0 top-1/2 -translate-y-1/2 z-10 opacity-45 hover:opacity-100 disabled:opacity-0 transition-opacity cursor-pointer ${theme.chrome}`}
              aria-label="Next page"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* PAGE-TURN MODE */}
        {prefs.mode === 'page' ? (
          <div
            ref={pageTurnAreaRef}
            onClick={handlePageAreaClick}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="flex-1 overflow-y-auto px-2.5 sm:px-6 md:px-14 py-3 sm:py-5 cursor-pointer"
          >
            <div className="max-w-3xl mx-auto min-h-full flex flex-col">
              {error && (
                <div className="mb-3 px-4 py-2.5 rounded-xl bg-[#2A2210] border border-[#D4A135]/60 text-xs text-[#FEF3C7] flex flex-wrap items-center justify-between gap-2">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void goToPage(page)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D4A135] text-[#11151C] font-bold cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              )}

              <article
                key={`${turnKey}-${page}`}
                className={`flex-1 rounded-2xl border shadow-xl px-5 sm:px-10 md:px-12 py-6 sm:py-9 ${theme.page} ${fontClass} ${
                  turnDir === 'next'
                    ? 'animate-page-next'
                    : turnDir === 'prev'
                      ? 'animate-page-prev'
                      : ''
                }`}
                style={{fontSize: `${prefs.fontSize}px`, lineHeight: prefs.lineHeight}}
              >
                {loading ? (
                  <div className="flex flex-col items-center justify-center py-24 gap-3 opacity-80">
                    <Loader2 className="w-7 h-7 animate-spin text-[#D4A135]" />
                    <div className="text-xs font-sans font-semibold">
                      Opening full book from Project Gutenberg...
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={`text-[10px] font-mono uppercase tracking-widest mb-4 flex justify-between opacity-55`}>
                      <span className="truncate pr-3">{title}</span>
                      <span className="shrink-0">Page {page}</span>
                    </div>
                    {renderFormattedText(pageText)}
                  </>
                )}
              </article>

              {!loading && hintShown && (
                <div className={`text-center text-[11px] font-sans mt-2.5 opacity-75 ${theme.muted}`}>
                  Tap left/right side or swipe to turn pages · Tap center to hide bars
                </div>
              )}
            </div>
          </div>
        ) : (
          /* CONTINUOUS SCROLL MODE */
          <div
            ref={scrollAreaRef}
            onScroll={handleContinuousScroll}
            className="flex-1 overflow-y-auto px-2.5 sm:px-6 md:px-10 py-4"
          >
            <div className="max-w-3xl mx-auto space-y-5">
              {error && (
                <div className="px-4 py-2.5 rounded-xl bg-[#2A2210] border border-[#D4A135]/60 text-xs text-[#FEF3C7] flex flex-wrap items-center justify-between gap-2">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => void goToPage(page)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D4A135] text-[#11151C] font-bold cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              )}

              {loading ? (
                <div className={`rounded-2xl border p-16 flex flex-col items-center justify-center gap-3 ${theme.page}`}>
                  <Loader2 className="w-7 h-7 animate-spin text-[#D4A135]" />
                  <div className="text-xs font-sans font-semibold opacity-80">
                    Loading continuous scroll view...
                  </div>
                </div>
              ) : (
                <>
                  {scrollChunks.map((chunk) => (
                    <article
                      key={chunk.page}
                      data-reader-page={chunk.page}
                      className={`rounded-2xl border shadow-md px-5 sm:px-10 md:px-12 py-6 sm:py-9 ${theme.page} ${fontClass}`}
                      style={{fontSize: `${prefs.fontSize}px`, lineHeight: prefs.lineHeight}}
                    >
                      <div className={`text-[10px] font-mono uppercase tracking-widest mb-4 flex justify-between opacity-55`}>
                        <span className="truncate pr-3">{title}</span>
                        <span className="shrink-0">Page {chunk.page} of {totalPages}</span>
                      </div>
                      {renderFormattedText(chunk.text)}
                    </article>
                  ))}

                  {scrollChunks.length > 0 &&
                    scrollChunks[scrollChunks.length - 1].page < totalPages && (
                      <div className="flex justify-center py-4">
                        <button
                          type="button"
                          disabled={loadingMore}
                          onClick={() => void loadMoreScrollPages()}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-bold cursor-pointer"
                        >
                          {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          {loadingMore ? 'Loading next pages...' : 'Load Next Pages'}
                        </button>
                      </div>
                    )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Scrubber & Navigation Bar */}
      <footer
        className={`shrink-0 border-t backdrop-blur-md transition-all duration-200 ${theme.chrome} ${
          chromeVisible || showToc || showSettings ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none h-0 overflow-hidden border-t-0'
        }`}
        style={{paddingBottom: 'env(safe-area-inset-bottom)'}}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-5 py-2.5 space-y-2">
          {/* Interactive Page Slider */}
          <div className="flex items-center gap-3">
            <span className={`text-[10px] font-mono w-10 ${theme.muted}`}>p. {page}</span>
            <input
              type="range"
              min={1}
              max={Math.max(1, totalPages)}
              value={Math.min(page, Math.max(1, totalPages))}
              onChange={(e) => setPageJumpInput(e.target.value)}
              onMouseUp={(e) => {
                const val = Number((e.target as HTMLInputElement).value);
                void goToPage(val, val > page ? 'next' : 'prev');
              }}
              onTouchEnd={(e) => {
                const val = Number((e.target as HTMLInputElement).value);
                void goToPage(val, val > page ? 'next' : 'prev');
              }}
              className="flex-1 accent-[#D4A135] cursor-pointer"
              aria-label="Page scrubber"
            />
            <span className={`text-[10px] font-mono w-12 text-right ${theme.muted}`}>
              {percent}%
            </span>
          </div>

          {/* Prev / Jump / Next */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={loading || page <= 1}
              onClick={() => void goToPage(page - 1, 'prev')}
              className={`px-3.5 py-2 rounded-lg border disabled:opacity-35 text-xs font-bold flex items-center gap-1 cursor-pointer ${theme.divider}`}
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>

            <form onSubmit={handleJumpSubmit} className={`flex items-center gap-1.5 text-xs font-mono ${theme.muted}`}>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageJumpInput}
                onChange={(e) => setPageJumpInput(e.target.value)}
                className={`w-16 px-2 py-1 rounded border bg-transparent text-center font-bold ${theme.divider}`}
                aria-label="Jump to page number"
              />
              <span>/ {totalPages}</span>
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-[#D4A135]/20 hover:bg-[#D4A135]/35 text-[#D4A135] font-sans font-bold cursor-pointer"
              >
                Go
              </button>
            </form>

            <button
              type="button"
              disabled={loading || page >= totalPages}
              onClick={() => void goToPage(page + 1, 'next')}
              className="px-3.5 py-2 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] disabled:opacity-35 text-[#11151C] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
