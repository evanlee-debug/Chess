import {useMemo, useState} from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Library,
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
}

interface ReadingModuleProps {
  settings: ChessSettings;
  onChangeReligion?: (religion: ReligionId) => void;
  onReadDaily?: () => void;
}

const GENRE_FILTERS: Array<'All' | FreeLibraryBook['genre']> = [
  'All',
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
  const [genreFilter, setGenreFilter] = useState<'All' | FreeLibraryBook['genre']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GutendexSearchBook[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [reader, setReader] = useState<ActiveReaderState | null>(null);

  const filteredCuratedBooks = useMemo(
    () =>
      genreFilter === 'All'
        ? FREE_PUBLIC_DOMAIN_LIBRARY
        : FREE_PUBLIC_DOMAIN_LIBRARY.filter((b) => b.genre === genreFilter),
    [genreFilter],
  );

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
  };

  const openBookReader = async (
    gutenbergId: number,
    title: string,
    author: string,
    page = 1,
    fallbackExcerpt?: string,
  ) => {
    setReader({
      gutenbergId,
      title,
      author,
      page,
      totalPages: 1,
      text: fallbackExcerpt ?? 'Loading public-domain book text...',
      sourceUrl: `https://www.gutenberg.org/ebooks/${gutenbergId}`,
      loading: true,
      error: null,
    });

    try {
      const res = await fetch(
        `/api/books/read?id=${encodeURIComponent(gutenbergId)}&page=${encodeURIComponent(page)}`,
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
      if (!res.ok || !data.text) {
        setReader((prev) =>
          prev
            ? {
                ...prev,
                loading: false,
                text: fallbackExcerpt ?? prev.text,
                error: data.error ?? 'Full edition unavailable; showing preview excerpt.',
              }
            : null,
        );
        return;
      }
      setReader({
        gutenbergId,
        title: data.title ?? title,
        author: data.author ?? author,
        page: data.page ?? page,
        totalPages: data.totalPages ?? 1,
        text: data.text,
        sourceUrl: data.sourceUrl ?? `https://www.gutenberg.org/ebooks/${gutenbergId}`,
        loading: false,
        error: null,
      });
      onReadDaily?.();
    } catch {
      setReader((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              text: fallbackExcerpt ?? prev.text,
              error: 'Catalog connection interrupted; showing local preview excerpt.',
            }
          : null,
      );
    }
  };

  const handleSearchCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearchError(null);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as {books?: GutendexSearchBook[]; error?: string};
      if (!res.ok) {
        setSearchError(data.error ?? 'Unable to search book catalog right now.');
        setSearchResults([]);
        return;
      }
      setSearchResults(Array.isArray(data.books) ? data.books : []);
    } catch {
      setSearchError('Network error while searching Project Gutenberg catalog.');
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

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
            Adapts automatically to your worldview ({brand.appName}) plus thousands of free thrillers, horror, sci-fi, and chess books.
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
                Read free public-domain books directly inside ChessEon below, or browse official free & Five Nights at Freddy’s titles on Google Play Books and Amazon Kindle:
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

      {/* Live Paginated Reader View */}
      {reader && (
        <div className="bg-[#161B22] border border-[#22C55E]/60 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242B35] pb-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#F0F3F6]">
                {reader.title}
              </h3>
              <div className="text-xs text-[#8B949E] font-mono">
                {reader.author} · Page {reader.page} of {reader.totalPages}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={reader.loading || reader.page <= 1}
                onClick={() =>
                  void openBookReader(
                    reader.gutenbergId,
                    reader.title,
                    reader.author,
                    reader.page - 1,
                  )
                }
                className="px-2.5 py-1.5 rounded-md bg-[#0D1117] border border-[#2A323D] disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={reader.loading || reader.page >= reader.totalPages}
                onClick={() =>
                  void openBookReader(
                    reader.gutenbergId,
                    reader.title,
                    reader.author,
                    reader.page + 1,
                  )
                }
                className="px-2.5 py-1.5 rounded-md bg-[#0D1117] border border-[#2A323D] disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <a
                href={reader.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold flex items-center gap-1"
              >
                Source
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setReader(null)}
                className="p-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] cursor-pointer"
                aria-label="Close reader"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {reader.error && (
            <div className="px-3 py-2 rounded-lg bg-[#2A2210] border border-[#D4A135]/50 text-xs text-[#FEF3C7]">
              {reader.error}
            </div>
          )}

          <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-5 max-h-[420px] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#E6EDF3] font-serif">
            {reader.loading ? 'Fetching chapters from Project Gutenberg...' : reader.text}
          </div>
        </div>
      )}

      {/* Free Public-Domain Books Catalog & Live Search */}
      <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242B35] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
              Free Public-Domain Books (Thrillers, Suspense, Sci-Fi & Chess)
            </h2>
            <p className="text-xs text-[#8B949E]">
              Click Read Now to open any public-domain edition directly, or search over 70,000 free classics.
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
                {g}
              </button>
            ))}
          </div>

          {searchResults !== null && (
            <button
              type="button"
              onClick={() => {
                setSearchResults(null);
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[#FACC15] hover:underline cursor-pointer"
            >
              Clear Search ({searchResults.length})
            </button>
          )}
        </div>

        {searchError && (
          <div className="text-xs text-[#FCA5A5] bg-[#2A181A] border border-[#7F1D1D] rounded-lg p-3">
            {searchError}
          </div>
        )}

        {searchResults !== null ? (
          searchResults.length === 0 ? (
            <p className="text-xs text-[#8B949E] py-4">
              No public-domain books matched “{searchQuery}”. Try “Sherlock”, “Dracula”, “Chess”, or browse Google Books / Amazon Kindle links below.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {searchResults.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono text-[#22C55E]">
                      Gutenberg #{b.id} · {b.downloadCount.toLocaleString()} reads
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#F0F3F6] leading-snug">
                      {b.title}
                    </h3>
                    <div className="text-xs text-[#8B949E]">{b.author}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!b.hasText}
                    onClick={() => void openBookReader(b.id, b.title, b.author, 1)}
                    className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-40 text-[#052E16] text-xs font-bold cursor-pointer"
                  >
                    {b.hasText ? 'Read Free Now' : 'Metadata Only'}
                  </button>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredCuratedBooks.map((book) => (
              <div
                key={book.id}
                className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#FACC15]">
                    <span>{book.genre}</span>
                    <span>{book.year}</span>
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
                      1,
                      book.sampleExcerpt,
                    )
                  }
                  className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
                >
                  Read Free Now
                </button>
              </div>
            ))}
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
    </div>
  );
}
