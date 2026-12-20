import type {PieceSymbol} from 'chess.js';

export type NavModule =
  | 'home'
  | 'online'
  | 'midgame'
  | 'otb'
  | 'bots'
  | 'coach'
  | 'gambits'
  | 'variants'
  | 'puzzles'
  | 'lessons'
  | 'checkmates'
  | 'reading'
  | 'sandbox'
  | 'analysis'
  | 'community';

export type ReligionId =
  | 'secular'
  | 'christian'
  | 'islam'
  | 'judaism'
  | 'buddhism'
  | 'hinduism'
  | 'sikhism'
  | 'indigenous';

export type UiThemeId =
  | 'eon-gold'
  | 'chesscom'
  | 'heaven'
  | 'dark'
  | 'royal-purple'
  | 'emerald-cathedral'
  | 'midnight-sapphire'
  | 'crimson-rosewood';

export type BoardThemeId =
  | 'obsidian-gold'
  | 'heavenly-gold'
  | 'celestial-silver'
  | 'cathedral-marble'
  | 'stained-glass'
  | 'olive-grove'
  | 'classic-green'
  | 'tournament-brown'
  | 'ocean-blue'
  | 'midnight-dark'
  | 'wood-grain'
  | 'chesscom-walnut'
  | 'chesscom-bubblegum'
  | 'chesscom-icy'
  | 'royal-amethyst'
  | 'emerald-jade';

export type PieceStyleId = 'angelic' | 'biblical' | 'staunton' | 'neo' | 'high-contrast';

export type HighlightColor = 'red' | 'green' | 'yellow' | 'blue';

export type HintArrowStyleId =
  | 'chesscom-orange'
  | 'chesscom-green'
  | 'heaven-gold'
  | 'celestial-blue';

export type AnimationSpeedId = 'instant' | 'fast' | 'normal' | 'smooth';
export type EditFxPresetId = 'off' | 'skyfall' | 'fork-laser' | 'hud-bracket';

export interface BoardArrow {
  from: string;
  to: string;
  color: HighlightColor;
  label?: string;
}

export interface ChessSettings {
  religion?: ReligionId;
  uiTheme: UiThemeId;
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  legalMoveDots: boolean;
  liveEvalBar: boolean;
  coordinates: boolean;
  premoves: boolean;
  autoQueen: boolean;
  rightClickDraw: boolean;
  handDrawHintLines: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0 to 1
  flipped: boolean;
  animationSpeed?: AnimationSpeedId;
  showMoveClassification?: boolean;
  confirmResign?: boolean;
  highlightLastMove?: boolean;
  highlightCheck?: boolean;
  hintArrowStyle?: HintArrowStyleId;
  voiceAutoPlay?: boolean;
  editFxPreset?: EditFxPresetId;
  showSuggestionArrows?: boolean;
  showThreatArrows?: boolean;
  analysisMaxTimeMs?: number;
  playAs?: 'w' | 'b' | 'random';
  vibration?: boolean;
  emotes?: boolean;
  zenMode?: boolean;
}

export type ExperienceTier = 'beginner' | 'club' | 'advanced' | 'master';

export interface UserAccountProfile {
  uid: string;
  username: string;
  displayName: string;
  avatarEmblem: string;
  experienceTier: ExperienceTier;
  guildMotto: string;
  ratings: PlayerRatings;
  settings: ChessSettings;
  completedLessons: string[];
  masteryMap: Record<string, number>;
  unlockedAchievements?: string[];
  equippedBadgeId?: string | null;
  botsDefeated?: string[];
  stampedCountries?: string[];
}

export type BotPersonality = 'aggressive' | 'positional' | 'chaotic' | 'engine';
export type BotTier =
  | 'Coach'
  | 'Historical'
  | 'Scripture & Faith'
  | 'Pastors & Faith'
  | 'Beginner'
  | 'Chess.com Club'
  | 'Intermediate'
  | 'Advanced'
  | 'Global Masters'
  | 'Master & GM'
  | 'Superhuman'
  | 'Custom';

export interface BotProfile {
  id: string;
  name: string;
  elo: number | 'Infinity';
  tier: BotTier;
  avatar: string;
  tagline: string;
  personality: BotPersonality;
  playstyleLabel?: string;
  religions?: ReligionId[];
  countryCode?: string;
  countryName?: string;
  trashTalk: string[];
  isCustom?: boolean;
}

export interface GambitMoveStep {
  san: string;
  comment: string;
}

export interface GambitLine {
  id: string;
  name: string;
  eco: string;
  side: 'w' | 'b';
  style: 'aggressive' | 'solid';
  niche?: boolean;
  description: string;
  difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
  moves: GambitMoveStep[];
  isCustom?: boolean;
}

export type VariantType =
  | 'standard'
  | 'chess960'
  | 'koth'
  | 'three-check'
  | 'atomic'
  | 'antichess'
  | 'crazyhouse'
  | 'racing-kings'
  | 'horde'
  | 'fog-of-war'
  | 'duck'
  | 'marseillais';

export type PuzzleTheme =
  | 'Mate in 1'
  | 'Mate in 2'
  | 'Mate in 3'
  | 'Fork'
  | 'Pin'
  | 'Skewer'
  | 'Discovered Attack'
  | 'Sacrifice'
  | 'Mating patterns'
  | 'Deflection'
  | 'Attraction'
  | 'Quiet moves'
  | 'Pawn endgames'
  | 'Rook endgames'
  | 'Queen endgames'
  | 'Bishop endgames'
  | 'Knight endgames'
  | 'Opening tactics'
  | 'Middlegame tactics'
  | 'Attack the king'
  | 'Pawn promotion';

export interface ChessPuzzle {
  id: string;
  title: string;
  theme: PuzzleTheme;
  rating: number;
  fen: string;
  solution: string[]; // SAN or LAN moves alternating player, opponent, player...
  explanation: string;
}

export interface LessonStep {
  id: string;
  title: string;
  instruction: string;
  fen: string;
  targetMoves: string[]; // Legal SAN or UCI moves that pass this step
  hint: string;
  successNote: string;
}

export type LessonCategory =
  | 'fundamentals'
  | 'special-mates'
  | 'tactics'
  | 'gambits'
  | 'endgames';

export interface ChessLesson {
  id: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  rowId: string;
  rowTitle: string;
  rowSubtitle: string;
  rowOrder: number;
  nodeOrder: number;
  category: LessonCategory;
  pieceIcon?: PieceSymbol;
  isMilestone?: boolean;
  title: string;
  summary: string;
  steps: LessonStep[];
}

export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'book';

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number;
  evalAfterCp: number;
  cpLoss: number;
  bestMoveSan: string;
  bestMoveUci: string;
  classification: MoveClassification;
}

export interface ArchivedGame {
  id: string;
  date: string;
  mode: string;
  whiteName: string;
  blackName: string;
  whiteElo: string;
  blackElo: string;
  playerColor: 'w' | 'b';
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  pgn: string;
  startingFen?: string;
  variant?: VariantType;
}

export interface PlayerRatings {
  bullet: number;
  blitz: number;
  rapid: number;
  puzzle: number;
  puzzleRushHigh: number;
  streakDays: number;
  wins: number;
  draws: number;
  losses: number;
}
