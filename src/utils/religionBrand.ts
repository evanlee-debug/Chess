import type {BotProfile, ReligionId} from '../types/chess';

export interface ReligionBrandInfo {
  id: ReligionId;
  label: string;
  appName: string;
  wordmarkLeft: string;
  wordmarkRight: string;
  wordmarkSpace: boolean;
  subtitle: string;
  scriptureTierLabel: string;
  scriptureTierShort: string;
  quoteLabelWin: string;
  quoteLabelLoss: string;
  quoteLabelDraw: string;
}

export const RELIGION_OPTIONS: ReligionBrandInfo[] = [
  {
    id: 'secular',
    label: 'Secular / Non-Religious (ChessEon)',
    appName: 'ChessEon',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Eon',
    wordmarkSpace: false,
    subtitle: 'Universal strategy, history & classic chess arena',
    scriptureTierLabel: 'PHILOSOPHY & TRADITION',
    scriptureTierShort: 'Tradition',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Word of Resilience',
    quoteLabelDraw: 'Balanced Draw',
  },
  {
    id: 'christian',
    label: 'Christian (Chess Church)',
    appName: 'Chess Church',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Church',
    wordmarkSpace: true,
    subtitle: 'Christian fellowship, Bible figures, saints & guided play',
    scriptureTierLabel: 'BIBLE FIGURES & PROPHETS',
    scriptureTierShort: 'Bible',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Word of Encouragement',
    quoteLabelDraw: 'Peace in the Draw',
  },
  {
    id: 'islam',
    label: 'Muslim / Islam (Chess Masjid)',
    appName: 'Chess Masjid',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Masjid',
    wordmarkSpace: true,
    subtitle: 'Shatranj heritage, Islamic scholars & prophets',
    scriptureTierLabel: 'ISLAMIC SCHOLARS & PROPHETS',
    scriptureTierShort: 'Scholars & Prophets',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Steadfast Patience',
    quoteLabelDraw: 'Peace in the Draw',
  },
  {
    id: 'judaism',
    label: 'Jewish / Judaism (Chess Shul)',
    appName: 'Chess Shul',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Shul',
    wordmarkSpace: true,
    subtitle: 'Torah figures, Talmudic sages & sharp strategy',
    scriptureTierLabel: 'TORAH FIGURES & SAGES',
    scriptureTierShort: 'Torah & Sages',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Strength & Renewal',
    quoteLabelDraw: 'Balanced Draw',
  },
  {
    id: 'buddhism',
    label: 'Buddhist (Chess Sangha)',
    appName: 'Chess Sangha',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Sangha',
    wordmarkSpace: true,
    subtitle: 'Mindful calculation, Dharma teachers & calm focus',
    scriptureTierLabel: 'BUDDHIST TEACHERS & MASTERS',
    scriptureTierShort: 'Dharma',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Mindful Insight',
    quoteLabelDraw: 'Equanimity in the Draw',
  },
  {
    id: 'hinduism',
    label: 'Hindu (Chess Mandir)',
    appName: 'Chess Mandir',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Mandir',
    wordmarkSpace: true,
    subtitle: 'Chaturanga origins, epics, sages & clarity',
    scriptureTierLabel: 'HINDU EPICS & SAGES',
    scriptureTierShort: 'Epics & Sages',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Dharma & Perseverance',
    quoteLabelDraw: 'Harmony in the Draw',
  },
  {
    id: 'sikhism',
    label: 'Sikh (Chess Gurdwara)',
    appName: 'Chess Gurdwara',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Gurdwara',
    wordmarkSpace: true,
    subtitle: 'Sikh Gurus, courage, high spirits & fair play',
    scriptureTierLabel: 'SIKH GURUS & HEROES',
    scriptureTierShort: 'Gurus & Heroes',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Chardi Kala · Resilience',
    quoteLabelDraw: 'Balanced Draw',
  },
  {
    id: 'indigenous',
    label: 'Indigenous / Spiritual (Chess Circle)',
    appName: 'Chess Circle',
    wordmarkLeft: 'Chess',
    wordmarkRight: 'Circle',
    wordmarkSpace: true,
    subtitle: 'Ancestral wisdom, elders, patience & respect',
    scriptureTierLabel: 'INDIGENOUS ELDERS & LEADERS',
    scriptureTierShort: 'Elders',
    quoteLabelWin: 'Victory Reflection',
    quoteLabelLoss: 'Steady Spirit',
    quoteLabelDraw: 'Shared Circle Draw',
  },
];

export function getReligionBrand(religion?: ReligionId): ReligionBrandInfo {
  return (
    RELIGION_OPTIONS.find((item) => item.id === religion) ?? RELIGION_OPTIONS[0]
  );
}

const LEGACY_CHRISTIAN_ONLY_BOT_IDS = new Set([
  'bot-coach-jesus',
  'bot-jesus',
  'bot-coach-augustine',
  'bot-coach-pastor',
  'bot-pastor-lewis',
  'bot-mother-anna',
  'bot-pastor-roy',
  'bot-martin',
  'bot-wayne',
  'bot-jimmy',
  'bot-nelson',
  'bot-seraphim',
  'bot-heavenly-chorus',
]);

export function isBotVisibleForReligion(
  bot: BotProfile,
  religion: ReligionId = 'secular',
): boolean {
  if (bot.religions && bot.religions.length > 0) {
    return bot.religions.includes(religion);
  }

  const isLegacyChristianBot =
    LEGACY_CHRISTIAN_ONLY_BOT_IDS.has(bot.id) ||
    bot.id.startsWith('bot-st-') ||
    bot.id.startsWith('bot-archangel-');

  if (isLegacyChristianBot && religion !== 'christian') {
    return false;
  }
  return true;
}
