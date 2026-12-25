import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Library,
  Loader2,
  Search,
  ShieldCheck,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  FREE_KINDLE_AND_GOOGLE_LINKS,
  FREE_PUBLIC_DOMAIN_LIBRARY,
  LEGAL_AND_ATTRIBUTION_SECTIONS,
  PUBLIC_DOMAIN_COMICS,
  RELIGION_DAILY_READINGS,
  SCRIPTURE_PASSAGES_BY_RELIGION,
  type BookGenre,
  type ComicCatalogItem,
} from '../../catalog/readingLibrary';
import {
  BookReaderModal,
  type BookReaderTarget,
  type ReaderPrefs,
} from '../BookReaderModal';
import {ComicReaderModal} from '../ComicReaderModal';
import {LegalAttributionModal} from '../LegalAttributionModal';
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

interface ReadingProgressEntry {
  gutenbergId: number;
  title: string;
  author: string;
  page: number;
  totalPages: number;
  updatedAt: number;
}

interface ComicProgressEntry {
  comicId: string;
  page: number;
  totalPages: number;
  updatedAt: number;
}

type LibraryViewTab = 'books' | 'comics' | 'legal';
type ComicFilter = 'all' | 'cc-by' | 'public-domain';

const STORAGE_BOOKMARKS_KEY = 'chesseon_reader_progress_v1';
const STORAGE_COMIC_PROGRESS_KEY = 'chesseon_comic_progress_v1';
const STORAGE_SAVED_KEY = 'chesseon_reader_saved_v1';
const STORAGE_PREFS_KEY = 'chesseon_reader_prefs_v2';

interface ReadingModuleProps {
  settings: ChessSettings;
  onChangeReligion?: (religion: ReligionId) => void;
  onReadDaily?: () => void;
}

const GENRE_FILTERS: Array<'All' | 'Saved' | BookGenre> = [
  'All',
  'Saved',
  'Classics & Drama',
  'Adventure & Sci-Fi',
  'Thriller & Mystery',
  'Horror & Suspense',
  'Young Readers & Tales',
  'History & Essays',
  'Philosophy & Chess',
  'Bible & Scriptures',
  'World Religions',
];

const QUICK_SACRED_SHELF: Record<
  ReligionId,
  Array<{gutenbergId: number; label: string; short: string}>
> = {
  christian: [
    {gutenbergId: 10, label: 'Holy Bible (KJV)', short: 'All 66 books'},
    {gutenbergId: 8294, label: 'World English Bible', short: 'Modern English'},
    {gutenbergId: 8246, label: 'Book of Psalms', short: '150 Psalms'},
    {gutenbergId: 8247, label: 'Book of Proverbs', short: '31 chapters'},
    {gutenbergId: 8270, label: 'Gospel of John', short: 'Full Gospel'},
    {gutenbergId: 8267, label: 'Gospel of Matthew', short: 'Full Gospel'},
  ],
  islam: [
    {gutenbergId: 2800, label: 'The Quran (Rodwell)', short: '114 Surahs'},
    {gutenbergId: 7440, label: 'The Quran (Palmer)', short: 'Classic order'},
    {gutenbergId: 10, label: 'Bible (KJV)', short: 'Full text'},
    {gutenbergId: 2680, label: 'Meditations', short: 'Philosophy'},
  ],
  judaism: [
    {gutenbergId: 14368, label: 'Talmud & Midrashim', short: 'Hebraic Literature'},
    {gutenbergId: 8001, label: 'Genesis (Torah)', short: 'Full book'},
    {gutenbergId: 8246, label: 'Book of Psalms', short: '150 Psalms'},
    {gutenbergId: 77935, label: 'Book of Enoch', short: 'Full text'},
  ],
  buddhism: [
    {gutenbergId: 2017, label: 'The Dhammapada', short: 'Full verses'},
    {gutenbergId: 216, label: 'Tao Te Ching', short: '81 chapters'},
    {gutenbergId: 3330, label: 'Analects of Confucius', short: 'Full text'},
    {gutenbergId: 3283, label: 'The Upanishads', short: 'Classic'},
  ],
  hinduism: [
    {gutenbergId: 2388, label: 'Bhagavad Gita', short: 'Full poem'},
    {gutenbergId: 3283, label: 'The Upanishads', short: 'Full text'},
    {gutenbergId: 2017, label: 'The Dhammapada', short: 'Full verses'},
    {gutenbergId: 216, label: 'Tao Te Ching', short: '81 chapters'},
  ],
  sikhism: [
    {gutenbergId: 2388, label: 'Bhagavad Gita', short: 'Full poem'},
    {gutenbergId: 2800, label: 'The Quran', short: '114 Surahs'},
    {gutenbergId: 10, label: 'Holy Bible (KJV)', short: 'All 66 books'},
    {gutenbergId: 2017, label: 'The Dhammapada', short: 'Full verses'},
  ],
  indigenous: [
    {gutenbergId: 216, label: 'Tao Te Ching', short: 'Balance & harmony'},
    {gutenbergId: 2680, label: 'Meditations', short: 'Reflection'},
    {gutenbergId: 10, label: 'Holy Bible (KJV)', short: 'All 66 books'},
    {gutenbergId: 2017, label: 'The Dhammapada', short: 'Full verses'},
  ],
  secular: [
    {gutenbergId: 10, label: 'Holy Bible (KJV)', short: 'All 66 books'},
    {gutenbergId: 2800, label: 'The Quran', short: '114 Surahs'},
    {gutenbergId: 2017, label: 'The Dhammapada', short: 'Full verses'},
    {gutenbergId: 2388, label: 'Bhagavad Gita', short: 'Full poem'},
    {gutenbergId: 216, label: 'Tao Te Ching', short: '81 chapters'},
    {gutenbergId: 2680, label: 'Meditations', short: 'Marcus Aurelius'},
  ],
};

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

const DEFAULT_READER_PREFS: ReaderPrefs = {
  fontSize: 17,
  paper: 'sepia',
  mode: 'page',
  fontFamily: 'serif',
  lineHeight: 1.8,
};

export function ReadingModule({
  settings,
  onChangeReligion,
  onReadDaily,
}: ReadingModuleProps) {
  const activeReligion: ReligionId = settings.religion ?? 'secular';
  const brand = getReligionBrand(activeReligion);

  const [libraryTab, setLibraryTab] = useState<LibraryViewTab>('books');
  const [showLegalModal, setShowLegalModal] = useState(false);

  const dailyList = RELIGION_DAILY_READINGS[activeReligion] ?? RELIGION_DAILY_READINGS.secular;
  const [dailyOffset, setDailyOffset] = useState(0);
  const dailyReading =
    dailyList[(getDailySeedIndex(dailyList.length) + dailyOffset) % dailyList.length] ??
    dailyList[0];
  const [completedToday, setCompletedToday] = useState(false);

  const scriptureBooks = SCRIPTURE_PASSAGES_BY_RELIGION[activeReligion] ?? [];
  const [selectedPassageIdx, setSelectedPassageIdx] = useState(0);
  const [selectedChapterIdx, setSelectedChapterIdx] = useState(0);

  // Books Library State
  const [genreFilter, setGenreFilter] = useState<'All' | 'Saved' | BookGenre>('All');
  const [localFilterQuery, setLocalFilterQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GutendexSearchBook[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeBook, setActiveBook] = useState<BookReaderTarget | null>(null);

  // Comics Library State
  const [pepperComics, setPepperComics] = useState<ComicCatalogItem[]>([]);
  const [comicsLoading, setComicsLoading] = useState(false);
  const [comicsError, setComicsError] = useState<string | null>(null);
  const [comicFilter, setComicFilter] = useState<ComicFilter>('all');
  const [comicSearch, setComicSearch] = useState('');
  const [activeComic, setActiveComic] = useState<ComicCatalogItem | null>(null);
  const [comicProgress, setComicProgress] = useState<Record<string, ComicProgressEntry>>(() =>
    loadJsonStorage<Record<string, ComicProgressEntry>>(STORAGE_COMIC_PROGRESS_KEY, {}),
  );

  const [progressMap, setProgressMap] = useState<Record<string, ReadingProgressEntry>>(() =>
    loadJsonStorage<Record<string, ReadingProgressEntry>>(STORAGE_BOOKMARKS_KEY, {}),
  );
  const [savedIds, setSavedIds] = useState<number[]>(() =>
    loadJsonStorage<number[]>(STORAGE_SAVED_KEY, []),
  );
  const [readerPrefs, setReaderPrefs] = useState<ReaderPrefs>(() => ({
    ...DEFAULT_READER_PREFS,
    ...loadJsonStorage<Partial<ReaderPrefs>>(STORAGE_PREFS_KEY, {}),
  }));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(progressMap));
    } catch {
      // Ignore quota errors
    }
  }, [progressMap]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMIC_PROGRESS_KEY, JSON.stringify(comicProgress));
    } catch {
      // Ignore quota errors
    }
  }, [comicProgress]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(readerPrefs));
    } catch {
      // Ignore quota errors
    }
  }, [readerPrefs]);

  // Fetch CC BY 4.0 Pepper&Carrot episode feed when Comics tab opens
  const loadComicsFeed = useCallback(async () => {
    setComicsLoading(true);
    setComicsError(null);
    try {
      const res = await fetch('/api/comics/peppercarrot');
      const data = (await res.json()) as {comics?: ComicCatalogItem[]; error?: string};
      if (!res.ok) {
        setComicsError(data.error ?? 'Could not load Pepper&Carrot episodes right now.');
        return;
      }
      setPepperComics(Array.isArray(data.comics) ? data.comics : []);
    } catch {
      setComicsError('Unable to reach the comic feed right now. Vintage public-domain comics below are still available.');
    } finally {
      setComicsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (libraryTab === 'comics' && pepperComics.length === 0 && !comicsLoading) {
      void loadComicsFeed();
    }
  }, [comicsLoading, libraryTab, loadComicsFeed, pepperComics.length]);

  const allComics = useMemo(
    () => [...PUBLIC_DOMAIN_COMICS, ...pepperComics],
    [pepperComics],
  );

  const filteredComics = useMemo(() => {
    const q = comicSearch.trim().toLowerCase();
    return allComics.filter((c) => {
      if (comicFilter === 'cc-by' && c.license !== 'CC BY 4.0') return false;
      if (comicFilter === 'public-domain' && c.license !== 'Public Domain') return false;
      if (q && !c.title.toLowerCase().includes(q) && !c.author.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allComics, comicFilter, comicSearch]);

  const continueReadingList = useMemo(
    () =>
      Object.values(progressMap)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 4),
    [progressMap],
  );

  const filteredCuratedBooks = useMemo(() => {
    const q = localFilterQuery.trim().toLowerCase();
    return FREE_PUBLIC_DOMAIN_LIBRARY.filter((b) => {
      if (genreFilter === 'Saved' && !savedIds.includes(b.gutenbergId)) return false;
      if (genreFilter !== 'All' && genreFilter !== 'Saved' && b.genre !== genreFilter) return false;
      if (
        q &&
        !b.title.toLowerCase().includes(q) &&
        !b.author.toLowerCase().includes(q) &&
        !b.genre.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [genreFilter, localFilterQuery, savedIds]);

  const activePassage = scriptureBooks[selectedPassageIdx] ?? scriptureBooks[0];
  const activeChapter =
    activePassage?.chapters[selectedChapterIdx] ?? activePassage?.chapters[0];

  const sectionHeading =
    activeReligion === 'christian'
      ? 'Books, Bible & Free Comics'
      : activeReligion === 'islam'
        ? 'Books, Quran & Free Comics'
        : activeReligion === 'secular'
          ? 'Books, Scriptures & Free Comics'
          : `${brand.appName} Library & Free Comics`;

  const handleMarkDailyComplete = () => {
    setCompletedToday(true);
    onReadDaily?.();
    notifyApp({
      kind: 'streak',
      title: 'Daily Reading Complete!',
      subtitle: 'Great habit — your reading streak is saved.',
    });
  };

  const toggleSavedBook = useCallback((gutenbergId: number) => {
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
        : [gutenbergId, ...prev].slice(0, 80);
    });
  }, []);

  const openBook = useCallback(
    (
      gutenbergId: number,
      title: string,
      author: string,
      page?: number,
      fallbackExcerpt?: string,
    ) => {
      const savedPage = progressMap[String(gutenbergId)]?.page ?? 1;
      setActiveBook({
        gutenbergId,
        title,
        author,
        initialPage: Math.max(1, page ?? savedPage),
        fallbackExcerpt,
      });
      onReadDaily?.();
    },
    [onReadDaily, progressMap],
  );

  const handleProgress = useCallback(
    (entry: {
      gutenbergId: number;
      title: string;
      author: string;
      page: number;
      totalPages: number;
    }) => {
      setProgressMap((prev) => ({
        ...prev,
        [String(entry.gutenbergId)]: {
          ...entry,
          updatedAt: Date.now(),
        },
      }));
    },
    [],
  );

  const handleComicProgress = useCallback((comicId: string, page: number, totalPages: number) => {
    setComicProgress((prev) => ({
      ...prev,
      [comicId]: {comicId, page, totalPages, updatedAt: Date.now()},
    }));
  }, []);

  const handleUpdatePrefs = useCallback((patch: Partial<ReaderPrefs>) => {
    setReaderPrefs((prev) => ({...prev, ...patch}));
  }, []);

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
        b.genre.toLowerCase().includes(qLower) ||
        b.description.toLowerCase().includes(qLower),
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

  const quickSacredBooks = QUICK_SACRED_SHELF[activeReligion] ?? QUICK_SACRED_SHELF.christian;

  return (
    <div className="space-y-5">
      {/* Header & Top Navigation Tabs */}
      <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#FACC15]" />
              <h1 className="font-display text-xl font-extrabold text-[#F0F3F6]">
                {sectionHeading}
              </h1>
            </div>
            <p className="text-xs text-[#8B949E]">
              {FREE_PUBLIC_DOMAIN_LIBRARY.length} curated full-length books (plus 70,000+ searchable), full-color CC BY 4.0 &amp; Public-Domain comics with pictures, and full legal credits.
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

        {/* Main Sub-Tabs: Books | Comics | Legal */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#242B35]">
          <button
            type="button"
            onClick={() => setLibraryTab('books')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold border cursor-pointer ${
              libraryTab === 'books'
                ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#D4A135]/50'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Books &amp; Scriptures ({FREE_PUBLIC_DOMAIN_LIBRARY.length})
          </button>

          <button
            type="button"
            onClick={() => setLibraryTab('comics')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold border cursor-pointer ${
              libraryTab === 'comics'
                ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#D4A135]/50'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Free Comics ({allComics.length > 3 ? allComics.length : '42'})
          </button>

          <button
            type="button"
            onClick={() => setLibraryTab('legal')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold border cursor-pointer ${
              libraryTab === 'legal'
                ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#D4A135]/50'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Legal &amp; Credits
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: BOOKS & SCRIPTURES                                         */}
      {/* ================================================================= */}
      {libraryTab === 'books' && (
        <>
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
                      onClick={() => openBook(entry.gutenbergId, entry.title, entry.author, entry.page)}
                      className="text-left rounded-lg bg-[#0D1117] hover:bg-[#131820] border border-[#2A323D] hover:border-[#D4A135]/60 p-3 space-y-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F0F3F6] truncate">{entry.title}</div>
                        <div className="text-[11px] text-[#8B949E] truncate">{entry.author}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-[#21262D] overflow-hidden">
                          <div className="h-full bg-[#22C55E]" style={{width: `${Math.max(4, pct)}%`}} />
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-[#8B949E]">
                          <span>Page {entry.page} / {entry.totalPages}</span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Daily Reading + Quick Sacred Shelf */}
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
                  <div className="text-xs font-mono text-[#8B949E]">{dailyReading.reference}</div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDailyOffset((prev) => prev + 1)}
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

              <div className="pt-1 space-y-2">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#9BA6B2]">
                  Open Full Sacred Books
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {quickSacredBooks.map((item) => {
                    const meta = FREE_PUBLIC_DOMAIN_LIBRARY.find((b) => b.gutenbergId === item.gutenbergId);
                    const resumePage = progressMap[String(item.gutenbergId)]?.page;
                    return (
                      <button
                        key={item.gutenbergId}
                        type="button"
                        onClick={() =>
                          openBook(
                            item.gutenbergId,
                            meta?.title ?? item.label,
                            meta?.author ?? 'Sacred Text',
                            resumePage ?? 1,
                            meta?.sampleExcerpt,
                          )
                        }
                        className="text-left rounded-lg bg-[#0D1117] hover:bg-[#131820] border border-[#2A323D] hover:border-[#D4A135]/70 px-3 py-2.5 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-bold text-[#F0F3F6] truncate">{item.label}</div>
                        <div className="text-[10px] font-mono text-[#FACC15] truncate">
                          {resumePage && resumePage > 1 ? `Resume p. ${resumePage}` : item.short}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Scripture Highlights OR External Links */}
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
                            {sb.bookName.split('—')[0].trim()}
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
                      <p key={idx} className="text-xs text-[#E6EDF3] leading-relaxed font-serif">
                        {v}
                      </p>
                    ))}
                  </div>

                  {quickSacredBooks[0] && (
                    <button
                      type="button"
                      onClick={() => {
                        const first = quickSacredBooks[0];
                        const meta = FREE_PUBLIC_DOMAIN_LIBRARY.find((b) => b.gutenbergId === first.gutenbergId);
                        openBook(
                          first.gutenbergId,
                          meta?.title ?? first.label,
                          meta?.author ?? 'Full Edition',
                          progressMap[String(first.gutenbergId)]?.page ?? 1,
                          meta?.sampleExcerpt,
                        );
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      Open Full {quickSacredBooks[0].label}
                    </button>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Library className="w-4 h-4 text-[#22C55E]" />
                    <h3 className="font-display text-sm font-bold text-[#F0F3F6]">
                      Free External Libraries
                    </h3>
                  </div>
                  <p className="text-xs text-[#8B949E] leading-relaxed">
                    Browse official free public-domain libraries worldwide or switch to our <strong>Free Comics</strong> tab to read illustrated comics right here.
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

          {/* Full Books Shelf & Search */}
          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242B35] pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                  Full Library ({FREE_PUBLIC_DOMAIN_LIBRARY.length} Curated + 70,000+ Searchable)
                </h2>
                <p className="text-xs text-[#8B949E]">
                  All books are legal Public-Domain editions with tap/swipe page turn, continuous scroll, chapter jump, and saved bookmarks.
                </p>
              </div>

              <form onSubmit={handleSearchCatalog} className="flex gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setLocalFilterQuery(e.target.value);
                    }}
                    placeholder="Filter shelf or search Gutenberg..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="px-3 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer shrink-0"
                >
                  {searching ? 'Searching...' : 'Search All'}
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
                    setLocalFilterQuery('');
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
                  No public-domain books matched “{searchQuery}”. Try “Bible”, “Sherlock”, “Dickens”, “Verne”, or “Shakespeare”.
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
                            <span>Public Domain · #{b.id}</span>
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
                          onClick={() => openBook(b.id, b.title, b.author, resumePage ?? 1)}
                          className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-40 text-[#052E16] text-xs font-bold cursor-pointer"
                        >
                          {resumePage && resumePage > 1 ? `Resume Page ${resumePage}` : 'Open & Read'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )
            ) : filteredCuratedBooks.length === 0 ? (
              <p className="text-xs text-[#8B949E] py-4">
                No books matched that filter. Try another genre or clear your search.
              </p>
            ) : (
              <>
                <div className="text-[11px] font-mono text-[#8B949E]">
                  Showing {filteredCuratedBooks.length} curated books
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                            <span className="truncate pr-2">{book.genre}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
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
                          <div className="text-[9px] font-mono text-[#86EFAC] uppercase tracking-wider pt-0.5">
                            {book.license ?? 'Public Domain'} · Gutenberg
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openBook(
                              book.gutenbergId,
                              book.title,
                              book.author,
                              resumePage ?? 1,
                              book.sampleExcerpt,
                            )
                          }
                          className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
                        >
                          {resumePage && resumePage > 1 ? `Resume Page ${resumePage}` : 'Open & Read'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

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
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 2: FREE LEGAL COMICS WITH REAL PICTURES                       */}
      {/* ================================================================= */}
      {libraryTab === 'comics' && (
        <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242B35] pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                Free Illustrated Comics (Pictures Included Legally)
              </h2>
              <p className="text-xs text-[#8B949E]">
                Features all 39 full-color episodes of <strong>Pepper&amp;Carrot</strong> by David Revoy (CC BY 4.0) plus classic <strong>Public-Domain</strong> Golden Age &amp; newspaper comics with full credit and attribution.
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={comicSearch}
                onChange={(e) => setComicSearch(e.target.value)}
                placeholder="Search comic title or artist..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                {id: 'all' as ComicFilter, label: `All Comics (${allComics.length})`},
                {id: 'cc-by' as ComicFilter, label: `Pepper&Carrot · CC BY 4.0 (${pepperComics.length})`},
                {id: 'public-domain' as ComicFilter, label: `Vintage Public Domain (${PUBLIC_DOMAIN_COMICS.length})`},
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setComicFilter(f.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold border cursor-pointer ${
                    comicFilter === f.id
                      ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                      : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowLegalModal(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              View License &amp; Credits
            </button>
          </div>

          {comicsError && (
            <div className="text-xs text-[#FEF3C7] bg-[#2A2210] border border-[#D4A135]/50 rounded-lg p-3 flex items-center justify-between gap-2">
              <span>{comicsError}</span>
              <button
                type="button"
                onClick={() => void loadComicsFeed()}
                className="px-2.5 py-1 rounded bg-[#D4A135] text-[#11151C] font-bold cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {comicsLoading && pepperComics.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#9BA6B2]">
              <Loader2 className="w-4 h-4 animate-spin text-[#FACC15]" />
              Loading all 39 full-color Pepper&amp;Carrot episodes (CC BY 4.0)...
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {filteredComics.map((comic) => {
              const savedEntry = comicProgress[comic.id];
              const pct = savedEntry
                ? Math.round((savedEntry.page / Math.max(1, savedEntry.totalPages)) * 100)
                : 0;
              return (
                <div
                  key={comic.id}
                  className="rounded-xl border border-[#2A323D] bg-[#0D1117] overflow-hidden flex flex-col justify-between group"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setActiveComic(comic)}
                      className="block w-full aspect-[3/4] bg-[#161B22] overflow-hidden relative cursor-pointer"
                    >
                      <img
                        src={comic.coverUrl}
                        alt={comic.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 border border-[#D4A135]/60 text-[9px] font-mono font-bold text-[#FACC15]">
                        {comic.license}
                      </span>
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-mono text-[#F0F3F6]">
                        {comic.pageCount}p
                      </span>
                    </button>

                    <div className="p-3 space-y-1">
                      <h3 className="font-display text-xs sm:text-sm font-bold text-[#F0F3F6] leading-snug line-clamp-2">
                        {comic.title}
                      </h3>
                      <div className="text-[11px] text-[#9BA6B2] truncate">{comic.author}</div>
                      {comic.description && (
                        <p className="text-[11px] text-[#8B949E] line-clamp-2 leading-snug">
                          {comic.description}
                        </p>
                      )}
                      {savedEntry && (
                        <div className="pt-1 space-y-1">
                          <div className="h-1 w-full rounded-full bg-[#21262D] overflow-hidden">
                            <div className="h-full bg-[#FACC15]" style={{width: `${Math.max(4, pct)}%`}} />
                          </div>
                          <div className="text-[9px] font-mono text-[#8B949E]">
                            Page {savedEntry.page}/{savedEntry.totalPages} ({pct}%)
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-3 pb-3">
                    <button
                      type="button"
                      onClick={() => setActiveComic(comic)}
                      className="w-full py-2 px-3 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold cursor-pointer"
                    >
                      {savedEntry && savedEntry.page > 1 ? `Resume p. ${savedEntry.page}` : 'Read Comic'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-[11px] text-[#8B949E] bg-[#0D1117] border border-[#242B35] rounded-lg p-3 leading-relaxed">
            <strong>Attribution:</strong> <em>Pepper&amp;Carrot</em> by David Revoy (www.peppercarrot.com), licensed under{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#FACC15] hover:underline"
            >
              Creative Commons Attribution 4.0 (CC BY 4.0)
            </a>
            . Vintage comics (<em>Little Nemo in Slumberland</em>, <em>The Black Terror #14</em>, <em>The Green Lama #4</em>) are archived as Public Domain via Internet Archive.
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: LEGAL, COPYRIGHT & ATTRIBUTION CENTER                      */}
      {/* ================================================================= */}
      {libraryTab === 'legal' && (
        <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[#242B35] pb-3">
            <ShieldCheck className="w-5 h-5 text-[#FACC15]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                Legal, Copyright, Privacy &amp; Attribution Notices
              </h2>
              <p className="text-xs text-[#8B949E]">
                Full licensing disclosures for every book, scripture, and comic displayed in ChessEon.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {LEGAL_AND_ATTRIBUTION_SECTIONS.map((sec) => (
              <section
                key={sec.id}
                className="rounded-xl bg-[#0D1117] border border-[#242B35] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#F0F3F6]">{sec.heading}</h3>
                  <span className="px-2 py-0.5 rounded bg-[#D4A135]/15 border border-[#D4A135]/40 text-[10px] font-mono font-bold text-[#FACC15]">
                    {sec.badge}
                  </span>
                </div>
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-xs text-[#C9D1D9] leading-relaxed">
                    {p}
                  </p>
                ))}
                {sec.links && sec.links.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {sec.links.map((lnk) => (
                      <a
                        key={lnk.url}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161B22] hover:bg-[#21262D] border border-[#2A323D] text-[11px] font-semibold text-[#FACC15]"
                      >
                        {lnk.label}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      )}

      {/* Compact Legal Footer Strip on Every Library Tab */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#161B22] border border-[#242B35] text-[11px] text-[#8B949E]">
        <span>
          Public-Domain books via Project Gutenberg · Comics via Pepper&amp;Carrot (CC BY 4.0, David Revoy) &amp; Internet Archive (Public Domain).
        </span>
        <button
          type="button"
          onClick={() => setShowLegalModal(true)}
          className="inline-flex items-center gap-1.5 font-bold text-[#FACC15] hover:underline cursor-pointer shrink-0"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Terms, Privacy &amp; DMCA
        </button>
      </div>

      {/* Full-Screen Book Reader Modal */}
      {activeBook && (
        <BookReaderModal
          book={activeBook}
          saved={savedIds.includes(activeBook.gutenbergId)}
          prefs={readerPrefs}
          onUpdatePrefs={handleUpdatePrefs}
          onToggleSave={toggleSavedBook}
          onProgress={handleProgress}
          onClose={() => setActiveBook(null)}
        />
      )}

      {/* Full-Screen Comic Reader Modal */}
      {activeComic && (
        <ComicReaderModal
          comic={activeComic}
          initialPage={comicProgress[activeComic.id]?.page ?? 1}
          onProgress={handleComicProgress}
          onOpenLegal={() => setShowLegalModal(true)}
          onClose={() => setActiveComic(null)}
        />
      )}

      {/* Legal & Attribution Modal */}
      {showLegalModal && <LegalAttributionModal onClose={() => setShowLegalModal(false)} />}
    </div>
  );
}
