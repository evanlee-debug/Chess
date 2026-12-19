export type AchievementCategory =
  | 'Moves & Tactics'
  | 'Gambits & Openings'
  | 'Masters & Modes'
  | 'Study & Online';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export type AchievementIconKey =
  | 'zap'
  | 'crown'
  | 'shield'
  | 'sparkles'
  | 'swords'
  | 'flame'
  | 'target'
  | 'rocket'
  | 'book'
  | 'trophy'
  | 'eye'
  | 'globe'
  | 'compass'
  | 'award';

export interface AchievementDefinition {
  id: string;
  title: string;
  badgeLabel: string;
  description: string;
  category: AchievementCategory;
  tier: AchievementTier;
  icon: AchievementIconKey;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first-en-passant',
    title: 'Phantom Capture',
    badgeLabel: 'En Passant',
    description: 'Execute a legal en passant capture in a game.',
    category: 'Moves & Tactics',
    tier: 'silver',
    icon: 'zap',
  },
  {
    id: 'en-passant-mate',
    title: 'Legend of the Passing Pawn',
    badgeLabel: 'EP Mate',
    description: 'Deliver checkmate using an en passant capture.',
    category: 'Moves & Tactics',
    tier: 'diamond',
    icon: 'sparkles',
  },
  {
    id: 'kingside-castle',
    title: 'Safe Harbor',
    badgeLabel: 'Castled O-O',
    description: 'Castle kingside to protect your king and activate a rook.',
    category: 'Moves & Tactics',
    tier: 'bronze',
    icon: 'shield',
  },
  {
    id: 'queenside-castle',
    title: 'Opposite Wings',
    badgeLabel: 'Castled O-O-O',
    description: 'Castle queenside for a bold attacking setup.',
    category: 'Moves & Tactics',
    tier: 'bronze',
    icon: 'shield',
  },
  {
    id: 'underpromotion',
    title: 'Beyond the Queen',
    badgeLabel: 'Underpromote',
    description: 'Promote a pawn to a knight, rook, or bishop instead of a queen.',
    category: 'Moves & Tactics',
    tier: 'gold',
    icon: 'award',
  },
  {
    id: 'discovered-check',
    title: 'Hidden Battery',
    badgeLabel: 'Discovered Check',
    description: 'Unleash a discovered check by moving a blocking piece.',
    category: 'Moves & Tactics',
    tier: 'silver',
    icon: 'zap',
  },
  {
    id: 'smothered-mate',
    title: 'Philidor’s Cage',
    badgeLabel: 'Smothered Mate',
    description: 'Checkmate an enemy king trapped by its own pieces with a knight.',
    category: 'Moves & Tactics',
    tier: 'diamond',
    icon: 'crown',
  },
  {
    id: 'back-rank-mate',
    title: 'Corridor Finish',
    badgeLabel: 'Back-Rank Mate',
    description: 'Deliver a decisive back-rank checkmate behind trapped pawns.',
    category: 'Moves & Tactics',
    tier: 'silver',
    icon: 'swords',
  },
  {
    id: 'royal-fork',
    title: 'Double Trouble',
    badgeLabel: 'Fork Master',
    description: 'Fork two or more valuable enemy pieces in a single move.',
    category: 'Moves & Tactics',
    tier: 'bronze',
    icon: 'target',
  },
  {
    id: 'skewer-strike',
    title: 'Pierce the Line',
    badgeLabel: 'Skewer',
    description: 'Skewer an enemy king or queen to attack a piece behind it.',
    category: 'Moves & Tactics',
    tier: 'silver',
    icon: 'swords',
  },
  {
    id: 'pin-winner',
    title: 'Frozen Defender',
    badgeLabel: 'Pin Tactician',
    description: 'Pin an enemy piece against their king or queen.',
    category: 'Moves & Tactics',
    tier: 'bronze',
    icon: 'target',
  },
  {
    id: 'brilliant-sac',
    title: 'Calculated Sacrifice',
    badgeLabel: 'Brilliant !!',
    description: 'Offer a piece sacrifice with check or deep invasion.',
    category: 'Moves & Tactics',
    tier: 'gold',
    icon: 'sparkles',
  },
  {
    id: 'alien-gambit-master',
    title: 'Alien Invader',
    badgeLabel: 'Alien Gambit',
    description: 'Drill and master the Alien Gambit against the Caro-Kann.',
    category: 'Gambits & Openings',
    tier: 'gold',
    icon: 'rocket',
  },
  {
    id: 'five-gambits',
    title: 'Opening Architect',
    badgeLabel: '5 Gambits',
    description: 'Reach mastery in at least 5 gambits or opening lines.',
    category: 'Gambits & Openings',
    tier: 'silver',
    icon: 'compass',
  },
  {
    id: 'custom-repertoire',
    title: 'Personal Book',
    badgeLabel: 'Custom Line',
    description: 'Create and save your own custom opening line.',
    category: 'Gambits & Openings',
    tier: 'bronze',
    icon: 'book',
  },
  {
    id: 'first-bot-win',
    title: 'Opening Victory',
    badgeLabel: 'First Win',
    description: 'Defeat any bot opponent for the first time.',
    category: 'Masters & Modes',
    tier: 'bronze',
    icon: 'trophy',
  },
  {
    id: 'beat-5-bots',
    title: 'Club Contender',
    badgeLabel: '5 Bots Beaten',
    description: 'Defeat 5 different bots on the roster.',
    category: 'Masters & Modes',
    tier: 'silver',
    icon: 'swords',
  },
  {
    id: 'beat-15-bots',
    title: 'Arena Veteran',
    badgeLabel: '15 Bots Beaten',
    description: 'Defeat 15 different bots on the roster.',
    category: 'Masters & Modes',
    tier: 'gold',
    icon: 'trophy',
  },
  {
    id: 'beat-25-bots',
    title: 'Roster Conqueror',
    badgeLabel: '25 Bots Beaten',
    description: 'Defeat 25 different bots across the roster.',
    category: 'Masters & Modes',
    tier: 'diamond',
    icon: 'crown',
  },
  {
    id: 'beat-gm-bot',
    title: 'Giant Slayer',
    badgeLabel: 'GM Slayer',
    description: 'Defeat a Grandmaster-strength bot rated 2400+.',
    category: 'Masters & Modes',
    tier: 'diamond',
    icon: 'crown',
  },
  {
    id: 'chesscom-cat-slayer',
    title: 'Cat Tamer',
    badgeLabel: 'Cat Slayer',
    description: 'Outsmart Mittens or one of the feline chess bots.',
    category: 'Masters & Modes',
    tier: 'gold',
    icon: 'sparkles',
  },
  {
    id: 'piece-odds-win',
    title: 'Odds Challenger',
    badgeLabel: 'Odds Victor',
    description: 'Win a bot match while playing with a piece-odds handicap.',
    category: 'Masters & Modes',
    tier: 'gold',
    icon: 'flame',
  },
  {
    id: 'blindfold-win',
    title: 'Mind’s Eye',
    badgeLabel: 'Blindfold Win',
    description: 'Defeat a bot while playing in blindfold mode.',
    category: 'Masters & Modes',
    tier: 'diamond',
    icon: 'eye',
  },
  {
    id: 'country-stamp-1',
    title: 'Passport Opened',
    badgeLabel: '1 Nation',
    description: 'Stamp your first country in the World Passport.',
    category: 'Masters & Modes',
    tier: 'bronze',
    icon: 'globe',
  },
  {
    id: 'country-stamp-5',
    title: 'Global Challenger',
    badgeLabel: '5 Nations',
    description: 'Defeat opponents from 5 different countries.',
    category: 'Masters & Modes',
    tier: 'silver',
    icon: 'globe',
  },
  {
    id: 'country-stamp-15',
    title: 'World Traveler',
    badgeLabel: '15 Nations',
    description: 'Collect 15 nation stamps in your World Passport.',
    category: 'Masters & Modes',
    tier: 'diamond',
    icon: 'globe',
  },
  {
    id: 'puzzle-rush-10',
    title: 'Tactical Surge',
    badgeLabel: 'Rush 10+',
    description: 'Score 10 or more in a single Puzzle Rush run.',
    category: 'Study & Online',
    tier: 'gold',
    icon: 'flame',
  },
  {
    id: 'daily-puzzle-win',
    title: 'Daily Sharpener',
    badgeLabel: 'Daily Puzzle',
    description: 'Solve the Daily Random Puzzle.',
    category: 'Study & Online',
    tier: 'bronze',
    icon: 'target',
  },
  {
    id: 'vision-20',
    title: 'Board Coordinates',
    badgeLabel: 'Vision 20+',
    description: 'Score 20 or higher in the Vision coordinate trainer.',
    category: 'Study & Online',
    tier: 'silver',
    icon: 'eye',
  },
  {
    id: 'row-crown',
    title: 'Lesson Crown',
    badgeLabel: 'Row Crown',
    description: 'Complete an entire mastery row in Lessons.',
    category: 'Study & Online',
    tier: 'gold',
    icon: 'crown',
  },
  {
    id: 'daily-reader',
    title: 'Thoughtful Mind',
    badgeLabel: 'Daily Reader',
    description: 'Read a daily reflection or public-domain book excerpt.',
    category: 'Study & Online',
    tier: 'bronze',
    icon: 'book',
  },
  {
    id: 'game-review-explorer',
    title: 'Truth Seeker',
    badgeLabel: 'Game Analyst',
    description: 'Run a full engine Game Review in the Analysis Board.',
    category: 'Study & Online',
    tier: 'silver',
    icon: 'compass',
  },
  {
    id: 'online-victory',
    title: 'Arena Winner',
    badgeLabel: 'Online Win',
    description: 'Win a game in the Play Online arena.',
    category: 'Study & Online',
    tier: 'silver',
    icon: 'trophy',
  },
  {
    id: 'chesscom-bridge-scout',
    title: 'Bridge Scout',
    badgeLabel: 'PubAPI Scout',
    description: 'Look up a live Chess.com profile through the Bridge.',
    category: 'Study & Online',
    tier: 'bronze',
    icon: 'globe',
  },
];

export const ACHIEVEMENT_MAP: Record<string, AchievementDefinition> = Object.fromEntries(
  ACHIEVEMENTS.map((item) => [item.id, item]),
);
