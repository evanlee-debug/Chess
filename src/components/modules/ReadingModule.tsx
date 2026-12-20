import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Library,
  Loader2,
  Minus,
  Plus,
  RotateCw,
  Search,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FREE_KINDLE_AND_GOOGLE_LINKS,
  FREE_PUBLIC_DOMAIN_LIBRARY,
  RELIGION_DAILY_READINGS,
  SCRIPTURE_PASSAGES_BY_RELIGION,
  type FreeLibraryBook,
} from '../../catalog/readingLibrary';
import type {ChessSettings, ReligionId} from '../../types/chess';
import {notifyApp} from '../../utils/appNotify';
import {getReligionBrand, RELIGION_OPTIONS} from '../../utils/religionBrand';

interface GutendexSearchBook {
  id: number;
  title: string;
  author: string;
  subjects: string[];
  downloadCount: number;
  hasText: boolean;
}

interface ActiveReaderState {
  gutenbergId: number;
  title: string;
  author: string;
  page: number;
  totalPages: number;
  text: string;
  sourceUrl: string;
  loading: boolean;
  error: string | null;
  fallbackExcerpt?: string;
}

interface ReadingProgressEntry {
  gutenbergId: number;
  title: string;
  author: string;
  page: number;
  totalPages: number;
  updatedAt: number;
}

type ReaderPaperTheme = 'dark' | 'sepia' | 'light';

const STORAGE_BOOKMARKS_KEY = 'chesseon_reader_progress_v1';
const STORAGE_SAVED_KEY = 'chesseon_reader_saved_v1';
const STORAGE_PREFS_KEY = 'chesseon_reader_prefs_v1';

interface ReadingModuleProps {
  settings: ChessSettings;
  onChangeReligion?: (religion: ReligionId) => void;
  onReadDaily?: () => void;
}

const GENRE_FILTERS: Array<'All' | 'Saved' | FreeLibraryBook['genre']> = [
  'All',
  'Saved',
  'Thriller & Mystery',
  'Horror & Suspense',
  'Adventure & Sci-Fi',
  'Philosophy & Chess',
];

function getDailySeedIndex(length: number): number {
  if (length <= 1) return 0;
  const dateKey = new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 100003;
  }
  return hash % length;
}

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function ReadingModule({
  settings,
  onChangeReligion,
  onReadDaily,
}: ReadingModuleProps) {
  const activeReligion: ReligionId = settings.religion ?? 'secular';
  const brand = getReligionBrand(activeReligion);

  const dailyList = RELIGION_DAILY_READINGS[activeReligion] ?? RELIGION_DAILY_READINGS.secular;
  const [dailyOffset, setDailyOffset] = useState(0);
  const dailyReading =
    dailyList[(getDailySeedIndex(dailyList.length) + dailyOffset) % dailyList.length] ??
    dailyList[0];

  const [completedToday, setCompletedToday] = useState(false);

  const scriptureBooks = SCRIPTURE_PASSAGES_BY_RELIGION[activeReligion] ?? [];
  const [selectedPassageIdx, setSelectedPassageIdx] = useState(0);
  const [selectedChapterIdx, setSelectedChapterIdx] = useState(0);

  // Free Public-Domain Books Library State
  const [genreFilter, setGenreFilter] = useState<'All' | 'Saved' | FreeLibraryBook['genre']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GutendexSearchBook[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [reader, setReader] = useState<ActiveReaderState | null>(null);
  const [pageJumpInput, setPageJumpInput] = useState('1');

  const [progressMap, setProgressMap] = useState<Record<string, ReadingProgressEntry>>(() =>
    loadJsonStorage<Record<string, ReadingProgressEntry>>(STORAGE_BOOKMARKS_KEY, {}),
  );
  const [savedIds, setSavedIds] = useState<number[]>(() =>
    loadJsonStorage<number[]>(STORAGE_SAVED_KEY, []),
  );
  const [readerPrefs, setReaderPrefs] = useState<{fontSize: number; paper: ReaderPaperTheme}>(() =>
    loadJsonStorage<{fontSize: number; paper: ReaderPaperTheme}>(STORAGE_PREFS_KEY, {
      fontSize: 16,
      paper: 'dark',
    }),
  );

  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const activeRequestIdRef = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(progressMap));
    } catch {
      // Ignore storage quota errors
    }
  }, [progressMap]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(readerPrefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [readerPrefs]);

  const continueReadingList = useMemo(
    () =>
      Object.values(progressMap)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 4),
    [progressMap],
  );

  const filteredCuratedBooks = useMemo(() => {
    if (genreFilter === 'All') return FREE_PUBLIC_DOMAIN_LIBRARY;
    if (genreFilter === 'Saved') {
      return FREE_PUBLIC_DOMAIN_LIBRARY.filter((b) => savedIds.includes(b.gutenbergId));
    }
    return FREE_PUBLIC_DOMAIN_LIBRARY.filter((b) => b.genre === genreFilter);
  }, [genreFilter, savedIds]);

  const activePassage = scriptureBooks[selectedPassageIdx] ?? scriptureBooks[0];
  const activeChapter =
    activePassage?.chapters[selectedChapterIdx] ?? activePassage?.chapters[0];

  const sectionHeading =
    activeReligion === 'christian'
      ? 'Daily Bible Reading & Free Books'
      : activeReligion === 'islam'
        ? 'Daily Quran Study & Free Books'
        : activeReligion === 'secular'
          ? 'Daily Reading & Free Public-Domain Books'
          : `${brand.appName} Study & Free Books`;

  const shuffleDaily = () => {
    setDailyOffset((prev) => prev + 1);
  };

  const handleMarkDailyComplete = () => {
    setCompletedToday(true);
    onReadDaily?.();
    notifyApp({
      kind: 'streak',
      title: 'Daily Reading Complete!',
      subtitle: 'Great habit — your reading streak is saved.',
    });
  };

  const toggleSavedBook = (gutenbergId: number) => {
    setSavedIds((prev) => {
      const removing = prev.includes(gutenbergId);
      notifyApp({
        kind: removing ? 'info' : 'correct',
        title: removing ? 'Bookmark Removed' : 'Book Saved to Library',
        subtitle: removing
          ? 'Removed from your Saved tab.'
          : 'Find it anytime in your Saved filter.',
      });
      return removing
        ? prev.filter((id) => id !== gutenbergId)
        : [gutenbergId, ...prev].slice(0, 50);
    });
  };

  const openBookReader = async (
    gutenbergId: number,
    title: string,
    author: string,
    page?: number,
    fallbackExcerpt?: string,
  ) => {
    const savedPage = progressMap[String(gutenbergId)]?.page ?? 1;
    const targetPage = Math.max(1, page ?? savedPage);
    const reqId = ++activeRequestIdRef.current;

    setPageJumpInput(String(targetPage));
    setReader({
      gutenbergId,
      title,
      author,
      page: targetPage,
      totalPages: Math.max(1, progressMap[String(gutenbergId)]?.totalPages ?? 1),
      text: fallbackExcerpt ?? '',
      sourceUrl: `https://www.gutenberg.org/ebooks/${gutenbergId}`,
      loading: true,
      error: null,
      fallbackExcerpt,
    });

    try {
      const res = await fetch(
        `/api/books/read?id=${encodeURIComponent(gutenbergId)}&page=${encodeURIComponent(targetPage)}`,
      );
      const data = (await res.json()) as {
        title?: string;
        author?: string;
        page?: number;
        totalPages?: number;
        text?: string;
        sourceUrl?: string;
        error?: string;
      };
      if (reqId !== activeRequestIdRef.current) return;

      if (!res.ok || !data.text) {
        setReader((prev) =>
          prev
            ? {
                ...prev,
                loading: false,
                text: fallbackExcerpt ?? prev.text,
                error: data.error ?? 'Full edition temporarily unavailable. Try Retry or open on Project Gutenberg.',
              }
            : null,
        );
        return;
      }

      const resolvedPage = data.page ?? targetPage;
      const resolvedTotal = data.totalPages ?? 1;
      const resolvedTitle = data.title ?? title;
      const resolvedAuthor = data.author ?? author;

      setPageJumpInput(String(resolvedPage));
      setReader({
        gutenbergId,
        title: resolvedTitle,
        author: resolvedAuthor,
        page: resolvedPage,
        totalPages: resolvedTotal,
        text: data.text,
        sourceUrl: data.sourceUrl ?? `https://www.gutenberg.org/ebooks/${gutenbergId}`,
        loading: false,
        error: null,
        fallbackExcerpt,
      });

      setProgressMap((prev) => ({
        ...prev,
        [String(gutenbergId)]: {
          gutenbergId,
          title: resolvedTitle,
          author: resolvedAuthor,
          page: resolvedPage,
          totalPages: resolvedTotal,
          updatedAt: Date.now(),
        },
      }));

      if (readerScrollRef.current) {
        readerScrollRef.current.scrollTop = 0;
      }
      onReadDaily?.();
    } catch {
      if (reqId !== activeRequestIdRef.current) return;
      setReader((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              text: fallbackExcerpt ?? prev.text,
              error: 'Connection interrupted while loading this book. Tap Retry or open it on Project Gutenberg.',
            }
          : null,
      );
    }
  };

  // Keyboard shortcuts while reader modal is open
  useEffect(() => {
    if (!reader) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'Escape') {
        setReader(null);
      } else if (e.key === 'ArrowLeft' && !reader.loading && reader.page > 1) {
        void openBookReader(
          reader.gutenbergId,
          reader.title,
          reader.author,
          reader.page - 1,
          reader.fallbackExcerpt,
        );
      } else if (e.key === 'ArrowRight' && !reader.loading && reader.page < reader.totalPages) {
        void openBookReader(
          reader.gutenbergId,
          reader.title,
          reader.author,
          reader.page + 1,
          reader.fallbackExcerpt,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Lock page scroll while full-screen reader modal is open
  useEffect(() => {
    if (!reader) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [reader]);

  const handleSearchCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearchError(null);
      return;
    }

    const qLower = q.toLowerCase();
    const localMatches: GutendexSearchBook[] = FREE_PUBLIC_DOMAIN_LIBRARY.filter(
      (b) =>
        b.title.toLowerCase().includes(qLower) ||
        b.author.toLowerCase().includes(qLower) ||
        b.genre.toLowerCase().includes(qLower),
    ).map((b) => ({
      id: b.gutenbergId,
      title: b.title,
      author: b.author,
      subjects: [b.genre],
      downloadCount: 0,
      hasText: true,
    }));

    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as {books?: GutendexSearchBook[]; error?: string};
      if (!res.ok) {
        setSearchResults(localMatches);
        setSearchError(
          localMatches.length > 0
            ? 'Live catalog unavailable right now; showing instant local matches.'
            : (data.error ?? 'Unable to search book catalog right now.'),
        );
        return;
      }
      const remote = Array.isArray(data.books) ? data.books : [];
      const seen = new Set<number>();
      const merged: GutendexSearchBook[] = [];
      for (const item of [...localMatches, ...remote]) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
      setSearchResults(merged);
    } catch {
      setSearchResults(localMatches);
      setSearchError(
        localMatches.length > 0
          ? 'Offline mode: showing matching books from the built-in shelf.'
          : 'Network error while searching Project Gutenberg catalog.',
      );
    } finally {
      setSearching(false);
    }
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reader) return;
    const parsed = Math.max(1, Math.min(reader.totalPages, Math.floor(Number(pageJumpInput) || 1)));
    void openBookReader(
      reader.gutenbergId,
      reader.title,
      reader.author,
      parsed,
      reader.fallbackExcerpt,
    );
  };

  const paperStyles: Record<ReaderPaperTheme, string> = {
    dark: 'bg-[#0D1117] text-[#E6EDF3] border-[#242B35]',
    sepia: 'bg-[#F6EFE0] text-[#2D2418] border-[#D8C9A8]',
    light: 'bg-[#FFFFFF] text-[#111827] border-[#D1D5DB]',
  };

  const readerPercent = reader
    ? Math.round((reader.page / Math.max(1, reader.totalPages)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header & Worldview Switcher */}
      <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#FACC15]" />
            <h1 className="font-display text-xl font-extrabold text-[#F0F3F6]">
              {sectionHeading}
            </h1>
          </div>
          <p className="text-xs text-[#8B949E]">
            Adapts automatically to your worldview ({brand.appName}) plus thousands of free thrillers, horror, sci-fi, classics, and chess books.
          </p>
        </div>

        {onChangeReligion && (
          <div className="flex items-center gap-2">
            <label htmlFor="reading-worldview" className="text-xs font-semibold text-[#9BA6B2]">
              Section Mode:
            </label>
            <select
              id="reading-worldview"
              value={activeReligion}
              onChange={(e) => {
                onChangeReligion(e.target.value as ReligionId);
                setSelectedPassageIdx(0);
                setSelectedChapterIdx(0);
                setDailyOffset(0);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-bold text-[#FACC15] cursor-pointer"
            >
              {RELIGION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Continue Reading Shelf */}
      {continueReadingList.length > 0 && (
        <div className="bg-[#161B22] border border-[#D4A135]/40 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <BookmarkCheck className="w-4 h-4 text-[#FACC15]" />
            <h2 className="font-display text-sm font-bold text-[#F0F3F6]">Continue Reading</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {continueReadingList.map((entry) => {
              const pct = Math.round((entry.page / Math.max(1, entry.totalPages)) * 100);
              return (
                <button
                  key={entry.gutenbergId}
                  type="button"
                  onClick={() =>
                    void openBookReader(entry.gutenbergId, entry.title, entry.author, entry.page)
                  }
                  className="text-left rounded-lg bg-[#0D1117] hover:bg-[#131820] border border-[#2A323D] hover:border-[#D4A135]/60 p-3 space-y-2 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#F0F3F6] truncate">{entry.title}</div>
                    <div className="text-[11px] text-[#8B949E] truncate">{entry.author}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-[#21262D] overflow-hidden">
                      <div
                        className="h-full bg-[#22C55E]"
                        style={{width: `${Math.max(4, pct)}%`}}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-[#8B949E]">
                      <span>
                        Page {entry.page} / {entry.totalPages}
                      </span>
                      <span>{pct}%</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Daily Featured Reading Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-[#161B22] border border-[#D4A135]/45 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-[11px] font-mono font-bold text-[#FACC15] uppercase tracking-wider">
                Today’s {activeReligion === 'christian' ? 'Bible' : activeReligion === 'islam' ? 'Quran' : 'Daily'} Reading
              </div>
              <h2 className="font-display text-lg font-bold text-[#F0F3F6] mt-0.5">
                {dailyReading.title}
              </h2>
              <div className="text-xs font-mono text-[#8B949E]">
                {dailyReading.reference}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={shuffleDaily}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] text-xs font-semibold text-[#C9D1D9] cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#FACC15]" />
                Random Verse
              </button>
              <button
                type="button"
                onClick={handleMarkDailyComplete}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  completedToday
                    ? 'bg-[#1D2E25] border border-[#22C55E] text-[#86EFAC]'
                    : 'bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {completedToday ? 'Daily Reading Done' : 'Mark Read'}
              </button>
            </div>
          </div>

          <blockquote className="rounded-lg bg-[#0D1117] border border-[#242B35] p-4 text-sm sm:text-base text-[#F7F5F0] leading-relaxed font-serif">
            {dailyReading.text}
          </blockquote>

          <div className="flex items-start gap-2.5 text-xs text-[#9BA6B2] bg-[#0D1117]/60 border border-[#242B35] rounded-lg p-3">
            <Sparkles className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
            <p className="leading-relaxed">{dailyReading.reflection}</p>
          </div>
        </div>

        {/* Scripture Chapter Study OR Official Storefront Links */}
        <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
          {scriptureBooks.length > 0 && activePassage && activeChapter ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#F0F3F6]">
                    {activePassage.bookName}
                  </h3>
                  <p className="text-[11px] text-[#8B949E]">{activePassage.summary}</p>
                </div>
                {scriptureBooks.length > 1 && (
                  <select
                    value={selectedPassageIdx}
                    onChange={(e) => {
                      setSelectedPassageIdx(Number(e.target.value));
                      setSelectedChapterIdx(0);
                    }}
                    className="px-2 py-1 rounded bg-[#0D1117] border border-[#2A323D] text-[11px] font-semibold"
                    aria-label="Select scripture book"
                  >
                    {scriptureBooks.map((sb, idx) => (
                      <option key={sb.id} value={idx}>
                        {sb.bookName.split('·')[0].trim()}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activePassage.chapters.map((ch, idx) => (
                  <button
                    key={ch.title}
                    type="button"
                    onClick={() => setSelectedChapterIdx(idx)}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                      idx === selectedChapterIdx
                        ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                        : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2]'
                    }`}
                  >
                    {ch.title}
                  </button>
                ))}
              </div>

              <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-3.5 space-y-2 max-h-56 overflow-y-auto">
                {activeChapter.verses.map((v, idx) => (
                  <p key={idx} className="text-xs text-[#E6EDF3] leading-relaxed">
                    {v}
                  </p>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Library className="w-4 h-4 text-[#22C55E]" />
                <h3 className="font-display text-sm font-bold text-[#F0F3F6]">
                  Google Books & Amazon Kindle Free Picks
                </h3>
              </div>
              <p className="text-xs text-[#8B949E] leading-relaxed">
                Tap any book below to open the full text right inside ChessEon, or explore official free collections on Google Books and Amazon Kindle:
              </p>
              <div className="space-y-2">
                {FREE_KINDLE_AND_GOOGLE_LINKS.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0D1117] hover:bg-[#131820] border border-[#242B35] hover:border-[#D4A135]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#F0F3F6] truncate">{link.label}</div>
                      <div className="text-[10px] text-[#8B949E] truncate">{link.note}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Free Public-Domain Books Catalog & Live Search */}
      <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242B35] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
              Free Public-Domain Books ({FREE_PUBLIC_DOMAIN_LIBRARY.length} Curated + 70,000+ Searchable)
            </h2>
            <p className="text-xs text-[#8B949E]">
              Tap Read Free Now to open the full book immediately with bookmarks, paper themes, and font-size controls.
            </p>
          </div>

          <form onSubmit={handleSearchCatalog} className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search thrillers, mystery, sci-fi..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-3 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer shrink-0"
            >
              {searching ? 'Searching...' : 'Search'}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {GENRE_FILTERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setGenreFilter(g);
                  setSearchResults(null);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-bold border cursor-pointer ${
                  genreFilter === g && searchResults === null
                    ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                    : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2]'
                }`}
              >
                {g === 'Saved' ? `Saved (${savedIds.length})` : g}
              </button>
            ))}
          </div>

          {searchResults !== null && (
            <button
              type="button"
              onClick={() => {
                setSearchResults(null);
                setSearchQuery('');
                setSearchError(null);
              }}
              className="text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer"
            >
              Clear Search ({searchResults.length})
            </button>
          )}
        </div>

        {searchError && (
          <div className="text-xs text-[#FEF3C7] bg-[#2A2210] border border-[#D4A135]/50 rounded-lg p-3">
            {searchError}
          </div>
        )}

        {searchResults !== null ? (
          searchResults.length === 0 ? (
            <p className="text-xs text-[#8B949E] py-4">
              No public-domain books matched “{searchQuery}”. Try “Sherlock”, “Dracula”, “Chess”, or “Verne”.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {searchResults.map((b) => {
                const isSaved = savedIds.includes(b.id);
                const resumePage = progressMap[String(b.id)]?.page;
                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono text-[#22C55E]">
                        <span>Gutenberg #{b.id}</span>
                        <button
                          type="button"
                          onClick={() => toggleSavedBook(b.id)}
                          aria-label={isSaved ? 'Remove bookmark' : 'Save book'}
                          className="p-1 -m-1 text-[#9BA6B2] hover:text-[#FACC15] cursor-pointer"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-4 h-4 text-[#FACC15]" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#F0F3F6] leading-snug">
                        {b.title}
                      </h3>
                      <div className="text-xs text-[#8B949E]">{b.author}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!b.hasText}
                      onClick={() => void openBookReader(b.id, b.title, b.author, resumePage ?? 1)}
                      className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-40 text-[#052E16] text-xs font-bold cursor-pointer"
                    >
                      {resumePage && resumePage > 1 ? `Resume Page ${resumePage}` : 'Read Free Now'}
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredCuratedBooks.length === 0 ? (
          <p className="text-xs text-[#8B949E] py-4">
            No saved books yet. Tap the bookmark icon on any book to pin it here.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredCuratedBooks.map((book) => {
              const isSaved = savedIds.includes(book.gutenbergId);
              const resumePage = progressMap[String(book.gutenbergId)]?.page;
              return (
                <div
                  key={book.id}
                  className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#FACC15]">
                      <span>{book.genre}</span>
                      <div className="flex items-center gap-1.5">
                        <span>{book.year}</span>
                        <button
                          type="button"
                          onClick={() => toggleSavedBook(book.gutenbergId)}
                          aria-label={isSaved ? 'Remove from saved books' : 'Save book'}
                          className="text-[#9BA6B2] hover:text-[#FACC15] cursor-pointer"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-3.5 h-3.5 text-[#FACC15]" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#F0F3F6] leading-snug">
                      {book.title}
                    </h3>
                    <div className="text-[11px] font-semibold text-[#9BA6B2]">{book.author}</div>
                    <p className="text-xs text-[#8B949E] line-clamp-3 leading-relaxed">
                      {book.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void openBookReader(
                        book.gutenbergId,
                        book.title,
                        book.author,
                        resumePage ?? 1,
                        book.sampleExcerpt,
                      )
                    }
                    className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
                  >
                    {resumePage && resumePage > 1 ? `Resume Page ${resumePage}` : 'Read Free Now'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Storefront Links Row (visible even when scripture card is shown on top) */}
        {scriptureBooks.length > 0 && (
          <div className="pt-3 border-t border-[#242B35] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {FREE_KINDLE_AND_GOOGLE_LINKS.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0D1117] hover:bg-[#131820] border border-[#242B35] hover:border-[#D4A135]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F0F3F6] truncate">{link.label}</div>
                  <div className="text-[10px] text-[#8B949E] truncate">{link.note}</div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Full-Screen Live Book Reader Modal */}
      {reader && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={reader.title}
        >
          <div className="w-full max-w-4xl max-h-[94vh] flex flex-col bg-[#161B22] border border-[#2A323D] rounded-2xl shadow-2xl overflow-hidden">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#242B35] shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-extrabold text-[#F0F3F6] truncate">
                  {reader.title}
                </h3>
                <div className="text-[11px] text-[#8B949E] font-mono truncate">
                  {reader.author} · Page {reader.page} of {reader.totalPages} ({readerPercent}%)
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleSavedBook(reader.gutenbergId)}
                  className="p-2 rounded-lg bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] text-[#C9D1D9] cursor-pointer"
                  aria-label="Save book"
                >
                  {savedIds.includes(reader.gutenbergId) ? (
                    <BookmarkCheck className="w-4 h-4 text-[#FACC15]" />
                  ) : (
                    <Bookmark className="w-4 h-4" />
                  )}
                </button>
                <a
                  href={reader.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold text-[#E6EDF3]"
                >
                  Gutenberg
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setReader(null)}
                  className="p-2 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[#E6EDF3] cursor-pointer"
                  aria-label="Close reader"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Reading Progress Strip */}
            <div className="h-1 w-full bg-[#0D1117] shrink-0">
              <div
                className="h-full bg-[#22C55E] transition-all duration-200"
                style={{width: `${Math.max(2, readerPercent)}%`}}
              />
            </div>

            {/* Reader Appearance Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-[#242B35] bg-[#11151C] shrink-0">
              <div className="flex items-center gap-1.5">
                {(['dark', 'sepia', 'light'] as ReaderPaperTheme[]).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => setReaderPrefs((p) => ({...p, paper: theme}))}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold capitalize border cursor-pointer ${
                      readerPrefs.paper === theme
                        ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                        : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2]'
                    }`}
                  >
                    {theme}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setReaderPrefs((p) => ({...p, fontSize: Math.max(13, p.fontSize - 1)}))
                  }
                  className="p-1.5 rounded bg-[#0D1117] border border-[#2A323D] text-[#C9D1D9] cursor-pointer"
                  aria-label="Decrease font size"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono text-[#9BA6B2] w-10 text-center">
                  {readerPrefs.fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setReaderPrefs((p) => ({...p, fontSize: Math.min(24, p.fontSize + 1)}))
                  }
                  className="p-1.5 rounded bg-[#0D1117] border border-[#2A323D] text-[#C9D1D9] cursor-pointer"
                  aria-label="Increase font size"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {reader.error && (
              <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-[#2A2210] border border-[#D4A135]/50 text-xs text-[#FEF3C7] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span>{reader.error}</span>
                <button
                  type="button"
                  onClick={() =>
                    void openBookReader(
                      reader.gutenbergId,
                      reader.title,
                      reader.author,
                      reader.page,
                      reader.fallbackExcerpt,
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D4A135] text-[#11151C] font-bold cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  Retry
                </button>
              </div>
            )}

            {/* Book Text Body */}
            <div
              ref={readerScrollRef}
              className={`flex-1 overflow-y-auto m-3 sm:m-4 rounded-xl border p-5 sm:p-7 whitespace-pre-wrap leading-relaxed font-serif ${paperStyles[readerPrefs.paper]}`}
              style={{fontSize: `${readerPrefs.fontSize}px`}}
            >
              {reader.loading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 opacity-80">
                  <Loader2 className="w-6 h-6 animate-spin text-[#FACC15]" />
                  <div className="text-xs font-sans font-semibold">
                    Opening book from Project Gutenberg...
                  </div>
                </div>
              ) : (
                reader.text
              )}
            </div>

            {/* Bottom Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[#242B35] bg-[#11151C] shrink-0">
              <button
                type="button"
                disabled={reader.loading || reader.page <= 1}
                onClick={() =>
                  void openBookReader(
                    reader.gutenbergId,
                    reader.title,
                    reader.author,
                    reader.page - 1,
                    reader.fallbackExcerpt,
                  )
                }
                className="px-3 py-2 rounded-lg bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>

              <form onSubmit={handlePageJump} className="flex items-center gap-1.5 text-xs font-mono text-[#9BA6B2]">
                <span>Page</span>
                <input
                  type="number"
                  min={1}
                  max={reader.totalPages}
                  value={pageJumpInput}
                  onChange={(e) => setPageJumpInput(e.target.value)}
                  className="w-16 px-2 py-1 rounded bg-[#0D1117] border border-[#2A323D] text-center text-[#F0F3F6]"
                  aria-label="Jump to page"
                />
                <span>/ {reader.totalPages}</span>
                <button
                  type="submit"
                  className="px-2 py-1 rounded bg-[#21262D] hover:bg-[#30363D] text-[#E6EDF3] font-sans font-bold cursor-pointer"
                >
                  Go
                </button>
              </form>

              <button
                type="button"
                disabled={reader.loading || reader.page >= reader.totalPages}
                onClick={() =>
                  void openBookReader(
                    reader.gutenbergId,
                    reader.title,
                    reader.author,
                    reader.page + 1,
                    reader.fallbackExcerpt,
                  )
                }
                className="px-3 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-40 text-[#052E16] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
