import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Library,
  Search,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  FREE_KINDLE_AND_GOOGLE_LINKS,
  FREE_PUBLIC_DOMAIN_LIBRARY,
  RELIGION_DAILY_READINGS,
  SCRIPTURE_PASSAGES_BY_RELIGION,
  type FreeLibraryBook,
} from '../../catalog/readingLibrary';
import {
  BookReaderModal,
  type BookReaderTarget,
  type ReaderPrefs,
} from '../BookReaderModal';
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

const STORAGE_BOOKMARKS_KEY = 'chesseon_reader_progress_v1';
const STORAGE_SAVED_KEY = 'chesseon_reader_saved_v1';
const STORAGE_PREFS_KEY = 'chesseon_reader_prefs_v2';

interface ReadingModuleProps {
  settings: ChessSettings;
  onChangeReligion?: (religion: ReligionId) => void;
  onReadDaily?: () => void;
}

const GENRE_FILTERS: Array<'All' | 'Saved' | FreeLibraryBook['genre']> = [
  'All',
  'Saved',
  'Bible & Scriptures',
  'World Religions',
  'Thriller & Mystery',
  'Horror & Suspense',
  'Adventure & Sci-Fi',
  'Philosophy & Chess',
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
  const [activeBook, setActiveBook] = useState<BookReaderTarget | null>(null);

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
      ? 'Bible, Religious Texts & Free Books'
      : activeReligion === 'islam'
        ? 'Quran, World Scriptures & Free Books'
        : activeReligion === 'secular'
          ? 'World Scriptures, Bible & Free Books'
          : `${brand.appName} Scriptures & Free Books`;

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
        : [gutenbergId, ...prev].slice(0, 50);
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
            Read the full Bible, Quran, Dhammapada, Bhagavad Gita, Torah/Talmud literature & classics with tap, swipe, or continuous scroll page turning.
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
                  onClick={() => openBook(entry.gutenbergId, entry.title, entry.author, entry.page)}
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

      {/* Daily Featured Reading + Quick Full Sacred Books */}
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

          {/* Quick Open Full Sacred Books */}
          <div className="pt-2 space-y-2">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#9BA6B2]">
              Open Full Sacred Books
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {quickSacredBooks.map((item) => {
                const meta = FREE_PUBLIC_DOMAIN_LIBRARY.find(
                  (b) => b.gutenbergId === item.gutenbergId,
                );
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

        {/* Scripture Chapter Highlights + Direct Full-Book Button */}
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
                    const meta = FREE_PUBLIC_DOMAIN_LIBRARY.find(
                      (b) => b.gutenbergId === first.gutenbergId,
                    );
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
                  Full Libraries & External Free Editions
                </h3>
              </div>
              <p className="text-xs text-[#8B949E] leading-relaxed">
                Tap any book below to open the complete edition right inside ChessEon with tap-to-turn pages and scroll mode — or browse external free catalogs:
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
              Full Library ({FREE_PUBLIC_DOMAIN_LIBRARY.length} Curated + 70,000+ Searchable)
            </h2>
            <p className="text-xs text-[#8B949E]">
              Open any book to read page-by-page (tap left/right or swipe) or switch to continuous scroll, with chapter jump, paper themes, and saved bookmarks.
            </p>
          </div>

          <form onSubmit={handleSearchCatalog} className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Bible, Quran, Sherlock..."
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
              No public-domain books matched “{searchQuery}”. Try “Bible”, “Quran”, “Dhammapada”, “Sherlock”, or “Dracula”.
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
            No saved books yet. Tap the bookmark icon on any book to pin it here.
          </p>
        ) : (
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
        )}

        {/* Storefront Links Row */}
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

      {/* Full-Screen Portal Book Reader Modal */}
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
    </div>
  );
}
