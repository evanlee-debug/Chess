import type {ReligionId} from '../types/chess';

export interface DailyReadingItem {
  id: string;
  title: string;
  reference: string;
  text: string;
  reflection: string;
}

export interface ScriptureChapter {
  title: string;
  verses: string[];
}

export interface ScriptureBookSection {
  id: string;
  bookName: string;
  summary: string;
  chapters: ScriptureChapter[];
}

export interface FreeLibraryBook {
  id: string;
  gutenbergId: number;
  title: string;
  author: string;
  year: string;
  genre: 'Thriller & Mystery' | 'Horror & Suspense' | 'Adventure & Sci-Fi' | 'Philosophy & Chess';
  description: string;
  sampleExcerpt: string;
}

export interface ExternalStoreLink {
  label: string;
  platform: string;
  url: string;
  note: string;
}

export const RELIGION_DAILY_READINGS: Record<ReligionId, DailyReadingItem[]> = {
  christian: [
    {
      id: 'chr-prov-3',
      title: 'Wisdom & Straight Paths',
      reference: 'Proverbs 3:5–6',
      text: 'Trust in the Lord with all your heart, and do not lean on your own understanding. In all your ways acknowledge Him, and He will make straight your paths.',
      reflection: 'Pause before rushing your next combination—clarity grows when patience leads the mind.',
    },
    {
      id: 'chr-psalm-23',
      title: 'The Quiet Shepherd',
      reference: 'Psalm 23:1–3',
      text: 'The Lord is my shepherd; I shall not want. He restores my soul and leads me in paths of righteousness.',
      reflection: 'Calm stewardship guides both crowded boards and quiet daily decisions.',
    },
    {
      id: 'chr-matt-5',
      title: 'Light on a Hill',
      reference: 'Matthew 5:14–16',
      text: 'You are the light of the world. A city set on a hill cannot be hidden.',
      reflection: 'Practice fairness, encouragement, and sportsmanship across every online or local board.',
    },
  ],
  islam: [
    {
      id: 'isl-inshirah',
      title: 'Ease After Hardship',
      reference: 'Surah Ash-Sharh 94:5–6',
      text: 'For indeed, with hardship will be ease. Indeed, with hardship will be ease.',
      reflection: 'Even in cramped defensive positions, steady resilience turns difficulty into counterplay.',
    },
    {
      id: 'isl-asr',
      title: 'Value of Time',
      reference: 'Surah Al-Asr 103:1–3',
      text: 'By time, humanity walks toward loss—except those who hold faith, do good, and counsel one another to truth and patience.',
      reflection: 'Respect your clock, spend each tempo wisely, and treat every rival with courtesy.',
    },
  ],
  judaism: [
    {
      id: 'jud-avot-4',
      title: 'Learning From All',
      reference: 'Pirkei Avot 4:1',
      text: 'Who is wise? One who learns from every person. Who is strong? One who masters their own impulse.',
      reflection: 'Restraint before an impulsive sacrifice marks true strategic strength.',
    },
  ],
  buddhism: [
    {
      id: 'bud-dham-1',
      title: 'The Mind Precedes Action',
      reference: 'Dhammapada 1–2',
      text: 'Mind precedes all mental states. Speak or act with a clear, calm mind and happiness follows like a shadow.',
      reflection: 'See the board cleanly without attachment to fear or overconfidence.',
    },
  ],
  hinduism: [
    {
      id: 'hin-gita-2',
      title: 'Steadfast Action',
      reference: 'Bhagavad Gita 2.47–48',
      text: 'Focus wholly on the right action in front of you, remaining balanced in both victory and loss.',
      reflection: 'Look for the strongest objective move regardless of scoreboard anxiety.',
    },
  ],
  sikhism: [
    {
      id: 'sik-japji',
      title: 'Stepping With Courage',
      reference: 'Japji Sahib & Chardi Kala',
      text: 'Walk with truthful living, humility, and ever-rising spirit in every trial.',
      reflection: 'Win with grace, learn cleanly from defeats, and uplift fellow players.',
    },
  ],
  indigenous: [
    {
      id: 'ind-circle',
      title: 'The Listening Circle',
      reference: 'Elder Stewardship Wisdom',
      text: 'Observe the whole land before taking a step; every piece in the circle supports the community.',
      reflection: 'Coordinated pieces win together just as communities thrive through harmony.',
    },
  ],
  secular: [
    {
      id: 'sec-capablanca',
      title: 'The Simplicity Principle',
      reference: 'José Raúl Capablanca — Chess Fundamentals',
      text: 'Before calculating long tactical branches, harmonize your Rooks, activate your worst-placed piece, and secure your King.',
      reflection: 'Clear strategic priorities naturally unlock winning tactics.',
    },
    {
      id: 'sec-aurelius',
      title: 'Inner Citadel',
      reference: 'Marcus Aurelius — Meditations IV',
      text: 'You hold power over your own mind—not over random surprises. Realize this, and you will find calm strength.',
      reflection: 'Time trouble or sharp gambits cannot rattle a composed calculator.',
    },
  ],
};

export const SCRIPTURE_PASSAGES_BY_RELIGION: Partial<Record<ReligionId, ScriptureBookSection[]>> = {
  christian: [
    {
      id: 'chr-proverbs',
      bookName: 'Proverbs — Wisdom & Discipline',
      summary: 'Concise sayings on foresight, counsel, self-control, and steady judgment.',
      chapters: [
        {
          title: 'Proverbs 1–3 Highlights',
          verses: [
            '1:5 Let the wise hear and increase in learning, and the one who understands obtain guidance.',
            '3:5 Trust in the Lord with all your heart, and do not lean on your own understanding.',
            '15:1 A gentle answer turns away wrath, but a harsh word stirs up anger.',
            '27:17 Iron sharpens iron, and one person sharpens another.',
          ],
        },
      ],
    },
    {
      id: 'chr-psalms',
      bookName: 'Psalms — Courage & Peace',
      summary: 'Songs of steadiness, gratitude, and hope through tense moments.',
      chapters: [
        {
          title: 'Psalms 23 & 27 Highlights',
          verses: [
            '23:1 The Lord is my shepherd; I shall not want.',
            '27:1 The Lord is my light and my salvation; whom shall I fear?',
            '46:10 Be still, and know that God is steady above every storm.',
          ],
        },
      ],
    },
  ],
  islam: [
    {
      id: 'isl-short-surahs',
      bookName: 'Reflections From Short Surahs',
      summary: 'Core ethical verses on patience, gratitude, and thoughtful stewardship of time.',
      chapters: [
        {
          title: 'Al-Fatiha, Al-Asr & Ash-Sharh',
          verses: [
            '1:5 You alone we worship, and You alone we ask for help; guide us along the straight path.',
            '94:5–6 Indeed, with hardship comes ease.',
            '103:1–3 By time, guard patience, goodwill, and truth.',
          ],
        },
      ],
    },
  ],
  judaism: [
    {
      id: 'jud-avot',
      bookName: 'Pirkei Avot — Ethics of the Sages',
      summary: 'Timeless rabbinic teachings on lifelong study, patience, and integrity.',
      chapters: [
        {
          title: 'Avot Chapters 1–4',
          verses: [
            '1:14 If I am not for myself, who will be for me? And if I am only for myself, what am I?',
            '2:16 It is not upon you to finish the whole work, neither are you free to desist from it.',
            '4:1 Who is wise? One who learns from every person.',
          ],
        },
      ],
    },
  ],
  buddhism: [
    {
      id: 'bud-dhammapada',
      bookName: 'The Dhammapada — Clear Mind',
      summary: 'Verses cultivating attention, equanimity, and gentle clarity.',
      chapters: [
        {
          title: 'Twin Verses & Earnestness',
          verses: [
            '1. Mind precedes all phenomena; cultivate clarity first.',
            '21. Earnest mindfulness is the path to steadiness; heedlessness scatters focus.',
          ],
        },
      ],
    },
  ],
  hinduism: [
    {
      id: 'hin-gita',
      bookName: 'Bhagavad Gita — Steadfast Focus',
      summary: 'Dialogues on duty, detachment from anxiety, and clear decision-making.',
      chapters: [
        {
          title: 'Chapter 2 Highlights',
          verses: [
            '2.47 Focus on the craft of your action, without anxiety over the scoreboard.',
            '2.50 Skill in action performed with calm balance is Yoga.',
          ],
        },
      ],
    },
  ],
  sikhism: [
    {
      id: 'sik-wisdom',
      bookName: 'Sikh Teachings — Service & Courage',
      summary: 'Reflections on humility, Chardi Kala (resilient joy), and equality.',
      chapters: [
        {
          title: 'Core Maxims',
          verses: [
            'Truthful living stands higher than mere words; live with honesty and kindness.',
            'Share what you earn, honor all people, and face challenges with Chardi Kala.',
          ],
        },
      ],
    },
  ],
  indigenous: [
    {
      id: 'ind-council',
      bookName: 'Council & Stewardship Reflections',
      summary: 'Traditional insights honoring seven generations of foresight and balance.',
      chapters: [
        {
          title: 'Circle & Foresight',
          verses: [
            'Think seven steps ahead so your choices leave the board stronger for those who follow.',
            'Every piece in the circle carries responsibility—none is forgotten.',
          ],
        },
      ],
    },
  ],
};

export const FREE_PUBLIC_DOMAIN_LIBRARY: FreeLibraryBook[] = [
  {
    id: 'book-sherlock',
    gutenbergId: 1661,
    title: 'The Adventures of Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    year: '1892',
    genre: 'Thriller & Mystery',
    description: 'Twelve iconic deductive mysteries showcasing Holmes’s razor-sharp powers of calculation.',
    sampleExcerpt: 'Sharp observation turns tiny clues on the board into airtight deductive checkmates.',
  },
  {
    id: 'book-and-then',
    gutenbergId: 61262,
    title: 'The Mysterious Affair at Styles',
    author: 'Agatha Christie',
    year: '1920',
    genre: 'Thriller & Mystery',
    description: 'Hercule Poirot’s debut detective puzzle full of alibis, red herrings, and logic.',
    sampleExcerpt: 'Order and method untangle even the cleverest smokescreen around a quiet country manor.',
  },
  {
    id: 'book-thirty-nine-steps',
    gutenbergId: 558,
    title: 'The Thirty-Nine Steps',
    author: 'John Buchan',
    year: '1915',
    genre: 'Thriller & Mystery',
    description: 'A fast-paced espionage chase across the Scottish moors where one cipher holds every answer.',
    sampleExcerpt: 'One cryptic notebook forces an ordinary traveler into a breathless race across the Highlands.',
  },
  {
    id: 'book-dracula',
    gutenbergId: 345,
    title: 'Dracula',
    author: 'Bram Stoker',
    year: '1897',
    genre: 'Horror & Suspense',
    description: 'The classic Gothic epistolary thriller tracing strange journal entries from Transylvania to London.',
    sampleExcerpt: 'Candlelit castle corridors hide ancient secrets that unfold diary entry by diary entry.',
  },
  {
    id: 'book-frankenstein',
    gutenbergId: 84,
    title: 'Frankenstein',
    author: 'Mary Shelley',
    year: '1818',
    genre: 'Horror & Suspense',
    description: 'Shelley’s timeless suspense classic about ambition, responsibility, and the Arctic chase.',
    sampleExcerpt: 'Letters from an Arctic expedition introduce a cautionary tale of brilliant science gone too far.',
  },
  {
    id: 'book-poe-tales',
    gutenbergId: 2147,
    title: 'Tales of Mystery & Imagination',
    author: 'Edgar Allan Poe',
    year: '1845',
    genre: 'Horror & Suspense',
    description: 'Chilling short suspense stories paired with Poe’s analytical detective classic The Gold-Bug.',
    sampleExcerpt: 'Mood, atmosphere, and cryptograms collide in Poe’s unforgettable midnight tales.',
  },
  {
    id: 'book-jekyll-hyde',
    gutenbergId: 43,
    title: 'Strange Case of Dr Jekyll and Mr Hyde',
    author: 'Robert Louis Stevenson',
    year: '1886',
    genre: 'Horror & Suspense',
    description: 'A foggy London mystery examining hidden dualities behind locked laboratory doors.',
    sampleExcerpt: 'Quiet lawyer Gabriel Utterson follows dark footsteps down narrow London alleys.',
  },
  {
    id: 'book-time-machine',
    gutenbergId: 35,
    title: 'The Time Machine',
    author: 'H. G. Wells',
    year: '1895',
    genre: 'Adventure & Sci-Fi',
    description: 'A visionary inventor leaps hundreds of millennia forward in Wells’s foundational sci-fi novella.',
    sampleExcerpt: 'An after-dinner demonstration of four-dimensional geometry launches an impossible voyage.',
  },
  {
    id: 'book-treasure-island',
    gutenbergId: 120,
    title: 'Treasure Island',
    author: 'Robert Louis Stevenson',
    year: '1883',
    genre: 'Adventure & Sci-Fi',
    description: 'Sailing ships, coded treasure maps, and high-seas strategy with Long John Silver.',
    sampleExcerpt: 'An old sea chest yields a faded map marking a hidden cove across uncharted waters.',
  },
  {
    id: 'book-capablanca-fundamentals',
    gutenbergId: 33870,
    title: 'Chess Fundamentals',
    author: 'José Raúl Capablanca',
    year: '1921',
    genre: 'Philosophy & Chess',
    description: 'World Champion Capablanca’s crystal-clear manual on endgames, middle-game harmony, and winning technique.',
    sampleExcerpt: 'Begin from endgames to understand piece coordination before memorizing opening lines.',
  },
  {
    id: 'book-study-in-scarlet',
    gutenbergId: 244,
    title: 'A Study in Scarlet',
    author: 'Arthur Conan Doyle',
    year: '1887',
    genre: 'Thriller & Mystery',
    description: 'The very first Sherlock Holmes novel — London crime scenes, hidden motives, and crisp deduction.',
    sampleExcerpt: 'Watson meets the eccentric consulting detective who reads an entire life story from a single glance.',
  },
  {
    id: 'book-hound-baskervilles',
    gutenbergId: 2852,
    title: 'The Hound of the Baskervilles',
    author: 'Arthur Conan Doyle',
    year: '1902',
    genre: 'Thriller & Mystery',
    description: 'Foggy Dartmoor legends clash with cold reason in Holmes’s most atmospheric mystery.',
    sampleExcerpt: 'Footprints on a moonlit moor launch a chilling race to protect the heir of Baskerville Hall.',
  },
  {
    id: 'book-dorian-gray',
    gutenbergId: 174,
    title: 'The Picture of Dorian Gray',
    author: 'Oscar Wilde',
    year: '1890',
    genre: 'Horror & Suspense',
    description: 'A haunting Victorian fable about vanity, conscience, and a portrait that ages in secret.',
    sampleExcerpt: 'A wish uttered before a fresh canvas alters every choice that follows.',
  },
  {
    id: 'book-invisible-man',
    gutenbergId: 5230,
    title: 'The Invisible Man',
    author: 'H. G. Wells',
    year: '1897',
    genre: 'Horror & Suspense',
    description: 'A brilliant scientist unravels as a stranger in bandages brings terror to a quiet village.',
    sampleExcerpt: 'Winter snow blows into an English inn behind a mysterious traveler concealing his face.',
  },
  {
    id: 'book-20000-leagues',
    gutenbergId: 164,
    title: 'Twenty Thousand Leagues Under the Seas',
    author: 'Jules Verne',
    year: '1870',
    genre: 'Adventure & Sci-Fi',
    description: 'Voyage aboard Captain Nemo’s Nautilus across uncharted trenches and sunken wonders.',
    sampleExcerpt: 'Beneath the waves lies a silent mechanical kingdom steered by a brooding genius.',
  },
  {
    id: 'book-war-of-worlds',
    gutenbergId: 36,
    title: 'The War of the Worlds',
    author: 'H. G. Wells',
    year: '1898',
    genre: 'Adventure & Sci-Fi',
    description: 'The landmark alien invasion thriller that shaped modern science fiction.',
    sampleExcerpt: 'Across the gulf of space, keen intellects watched Earth with cold, calculating eyes.',
  },
  {
    id: 'book-metamorphosis',
    gutenbergId: 5200,
    title: 'The Metamorphosis',
    author: 'Franz Kafka',
    year: '1915',
    genre: 'Philosophy & Chess',
    description: 'A surreal masterpiece exploring duty, identity, and human empathy behind closed doors.',
    sampleExcerpt: 'Gregor Samsa woke one morning from uneasy dreams to find his world turned upside down.',
  },
  {
    id: 'book-pride-prejudice',
    gutenbergId: 1342,
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    year: '1813',
    genre: 'Philosophy & Chess',
    description: 'Razor-sharp wit, misread intentions, and unforgettable characters in Regency England.',
    sampleExcerpt: 'First impressions can blind even the cleverest observer until time reveals character.',
  },
  {
    id: 'book-alice-wonderland',
    gutenbergId: 11,
    title: 'Alice’s Adventures in Wonderland',
    author: 'Lewis Carroll',
    year: '1865',
    genre: 'Adventure & Sci-Fi',
    description: 'Whimsical logic puzzles, riddles, and fantastical characters — a longtime favorite of chess players.',
    sampleExcerpt: 'Down the rabbit hole lies a world where language and logic follow delightfully sideways rules.',
  },
  {
    id: 'book-moby-dick',
    gutenbergId: 2701,
    title: 'Moby-Dick',
    author: 'Herman Melville',
    year: '1851',
    genre: 'Adventure & Sci-Fi',
    description: 'The sweeping high-seas epic of obsession, endurance, and brotherhood aboard the Pequod.',
    sampleExcerpt: 'Call me Ishmael — whenever the spirit feels restless, the open ocean calls once more.',
  },
  {
    id: 'book-tale-two-cities',
    gutenbergId: 98,
    title: 'A Tale of Two Cities',
    author: 'Charles Dickens',
    year: '1859',
    genre: 'Philosophy & Chess',
    description: 'Courage, sacrifice, and redemption unfolding between London and revolutionary Paris.',
    sampleExcerpt: 'It was the best of times, it was the worst of times — a storm of hope and reckoning.',
  },
];

export const FREE_KINDLE_AND_GOOGLE_LINKS: ExternalStoreLink[] = [
  {
    label: 'Project Gutenberg Free Shelf',
    platform: 'Project Gutenberg',
    url: 'https://www.gutenberg.org/',
    note: '70,000+ legal public-domain ebooks readable online or downloadable free.',
  },
  {
    label: 'Google Books Free Classics',
    platform: 'Google Books',
    url: 'https://books.google.com/',
    note: 'Search full-view free classic literature, history, and chess manuals.',
  },
  {
    label: 'Amazon Kindle Free Top 100',
    platform: 'Amazon Kindle',
    url: 'https://www.amazon.com/Best-Sellers-Kindle-Store-eBooks/zgbs/digital-text/',
    note: 'Browse free Kindle classics, youth thrillers, and free-promo indie books.',
  },
  {
    label: 'Standard Ebooks Curated Editions',
    platform: 'Standard Ebooks',
    url: 'https://standardebooks.org/ebooks',
    note: 'Cleanly formatted public-domain mysteries, sci-fi, and philosophy books.',
  },
];
