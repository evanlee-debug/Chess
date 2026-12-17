import {Chess, type Move, type PieceSymbol} from 'chess.js';
import type {BotPersonality} from '../types/chess';

export interface PlaystyleWeights {
  label: string;
  mutualDefense: number;
  arkFortress: number;
  kingAttack: number;
  openFileRook: number;
  bishopPair: number;
  knightOutpost: number;
  earlyQueen: number;
  passedPawnEndgame: number;
  centerControl: number;
  sacrificeTolerance: number;
  openingLines: Record<string, string[]>;
}

const DEFAULT_WEIGHTS: PlaystyleWeights = {
  label: 'Balanced Classical',
  mutualDefense: 6,
  arkFortress: 6,
  kingAttack: 5,
  openFileRook: 10,
  bishopPair: 22,
  knightOutpost: 10,
  earlyQueen: -10,
  passedPawnEndgame: 14,
  centerControl: 8,
  sacrificeTolerance: 0,
  openingLines: {},
};

const WITTY_ALIEN_OPENING: Record<string, string[]> = {
  // Play 1.e4, invite Caro-Kann, execute 5.Ng5 and 6.Nxf7!! Alien Gambit
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e4'],
  'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w': ['d4'],
  'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w': ['Nc3', 'Nd2'],
  'rnbqkbnr/pp2pppp/2p5/8/3Pp3/2N5/PPP2PPP/R1BQKBNR w': ['Nxe4'],
  'r1bqkbnr/pp1npppp/2p5/8/3PN3/8/PPP2PPP/R1BQKBNR w': ['Ng5'],
  'rnbqkb1r/pp2pppp/2p2n2/8/3PN3/8/PPP2PPP/R1BQKBNR w': ['Nxf6+', 'Ng5'],
  'r1bqkb1r/pp1npppp/2p2n2/6N1/3P4/8/PPP2PPP/R1BQKBNR w': ['Nxf7', 'Bd3'],
  // Against 1...e5 aim for Fried Liver / Italian attack
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b': ['Nf6'],
  'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w': ['Ng5'],
  // As Black play aggressive Sicilian or Stafford
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['c5', 'e5'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['Nf6'],
};

const NOAH_ARK_OPENING: Record<string, string[]> = {
  // Compact Slav / London Ark Fortress
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['d4', 'Nf3'],
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['Bf4', 'c3', 'e3'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['c6', 'e6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['d5', 'c6'],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': ['c6', 'e6'],
};

const MANDELA_OPENING: Record<string, string[]> = {
  // Dignified long-game Queen's Pawn / Orthodox Defense
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['d4', 'Nf3', 'c4'],
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['c4', 'Nf3', 'e3'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e6', 'c6', 'e5'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['d5', 'e6'],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': ['e6', 'c6'],
};

const JESUS_OPENING: Record<string, string[]> = {
  // Classical peaceful Italian Harmony
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e4', 'd4'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['Nf3', 'Bc4'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['Bc4', 'Bb5'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e5', 'e6'],
  'rnbqkbnr/pppp1ppp/8/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b': ['Bc5', 'Be7'],
};

const MOSES_OPENING: Record<string, string[]> = {
  // Opens central c/d/e files for rooks
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['d4', 'c4', 'e4'],
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['c4', 'Nc3'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e5', 'c5'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['d5', 'c5'],
};

const KING_DAVID_OPENING: Record<string, string[]> = {
  // Fianchetto sniper diagonals + Nimzo/King's Indian slingshot
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['Nf3', 'g3', 'e4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['c5', 'd6', 'g6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['Nf6', 'g6'],
};

const EARLY_QUEEN_OPENING: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e4'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['Qh5', 'Qf3', 'Bc4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e5', 'Qh4'],
};

const ROSEN_TRAP_OPENING: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['d4', 'e4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e5'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['Nf6'],
  'rnbqkb1r/pppp1ppp/5n2/4N3/4P3/8/PPPP1PPP/RNBQKB1R b': ['Nc6'],
};

const GOTHAM_OPENING: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e4', 'c4'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['Nc3', 'Bc4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['c6', 'e5'],
};

const MITTENS_OPENING: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e4', 'd4', 'c4', 'f4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['c5', 'e5', 'c6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['Nf6', 'f5'],
};

const STYLE_MAP: Record<string, Partial<PlaystyleWeights>> = {
  'bot-witty-alien': {
    label: 'Alien Gambit & f7 King Hunt',
    kingAttack: 24,
    knightOutpost: 22,
    earlyQueen: 12,
    sacrificeTolerance: 45,
    arkFortress: 0,
    openingLines: WITTY_ALIEN_OPENING,
  },
  'bot-coach-witty': {
    label: 'Alien Gambit & f7 King Hunt',
    kingAttack: 24,
    knightOutpost: 22,
    earlyQueen: 12,
    sacrificeTolerance: 45,
    arkFortress: 0,
    openingLines: WITTY_ALIEN_OPENING,
  },
  'bot-noah': {
    label: 'The Ark Fortress',
    arkFortress: 22,
    mutualDefense: 18,
    kingAttack: 2,
    earlyQueen: -25,
    passedPawnEndgame: 18,
    openingLines: NOAH_ARK_OPENING,
  },
  'bot-nuh': {
    label: 'The Ark Fortress',
    arkFortress: 22,
    mutualDefense: 18,
    kingAttack: 2,
    earlyQueen: -25,
    passedPawnEndgame: 18,
    openingLines: NOAH_ARK_OPENING,
  },
  'bot-nelson-mandela': {
    label: 'Long Walk Endgame Fortress',
    mutualDefense: 16,
    arkFortress: 16,
    passedPawnEndgame: 28,
    openFileRook: 18,
    earlyQueen: -18,
    centerControl: 12,
    openingLines: MANDELA_OPENING,
  },
  'bot-jesus': {
    label: 'Peaceful Harmony & Rescue',
    mutualDefense: 20,
    arkFortress: 14,
    bishopPair: 28,
    kingAttack: 4,
    earlyQueen: -20,
    passedPawnEndgame: 16,
    openingLines: JESUS_OPENING,
  },
  'bot-coach-jesus': {
    label: 'Peaceful Harmony & Rescue',
    mutualDefense: 20,
    arkFortress: 14,
    bishopPair: 28,
    kingAttack: 4,
    earlyQueen: -20,
    passedPawnEndgame: 16,
    openingLines: JESUS_OPENING,
  },
  'bot-moses': {
    label: 'Parting the Center Files',
    openFileRook: 26,
    centerControl: 18,
    bishopPair: 26,
    passedPawnEndgame: 20,
    openingLines: MOSES_OPENING,
  },
  'bot-musa': {
    label: 'Parting the Center Files',
    openFileRook: 26,
    centerControl: 18,
    bishopPair: 26,
    passedPawnEndgame: 20,
    openingLines: MOSES_OPENING,
  },
  'bot-king-david': {
    label: 'Sling-Shot Precision',
    bishopPair: 30,
    knightOutpost: 22,
    kingAttack: 18,
    centerControl: 14,
    openingLines: KING_DAVID_OPENING,
  },
  'bot-dawud': {
    label: 'Sling-Shot Precision',
    bishopPair: 30,
    knightOutpost: 22,
    kingAttack: 18,
    centerControl: 14,
    openingLines: KING_DAVID_OPENING,
  },
  'bot-king-solomon': {
    label: 'House of Wisdom Balance',
    mutualDefense: 16,
    bishopPair: 32,
    centerControl: 16,
    passedPawnEndgame: 24,
    openFileRook: 18,
  },
  'bot-sulayman': {
    label: 'House of Wisdom Balance',
    mutualDefense: 16,
    bishopPair: 32,
    centerControl: 16,
    passedPawnEndgame: 24,
    openFileRook: 18,
  },
  'bot-nelson': {
    label: 'Early Queen Raids',
    earlyQueen: 28,
    kingAttack: 18,
    openingLines: EARLY_QUEEN_OPENING,
  },
  'bot-jimmy': {
    label: 'Early Queen & f7 Bells',
    earlyQueen: 22,
    kingAttack: 14,
    bishopPair: 24,
  },
  'bot-eric-rosen': {
    label: 'Stafford & Sneaky Traps',
    knightOutpost: 20,
    kingAttack: 16,
    earlyQueen: 8,
    openingLines: ROSEN_TRAP_OPENING,
  },
  'bot-gotham': {
    label: 'Vienna & THE ROOOK',
    openFileRook: 26,
    kingAttack: 16,
    sacrificeTolerance: 25,
    openingLines: GOTHAM_OPENING,
  },
  'bot-coach-levy': {
    label: 'Danger Levels & Vienna',
    openFileRook: 24,
    kingAttack: 15,
    openingLines: GOTHAM_OPENING,
  },
  'bot-mittens': {
    label: 'Sneaky Cat Mind-Games',
    kingAttack: 18,
    knightOutpost: 20,
    openFileRook: 18,
    passedPawnEndgame: 22,
    openingLines: MITTENS_OPENING,
  },
  'bot-tal': {
    label: 'Sacrificial Dark Forest',
    kingAttack: 28,
    knightOutpost: 22,
    openFileRook: 20,
    sacrificeTolerance: 55,
  },
  'bot-morphy': {
    label: 'Romantic Open-File Assault',
    kingAttack: 24,
    openFileRook: 26,
    bishopPair: 30,
    centerControl: 18,
  },
  'bot-capablanca': {
    label: 'Crystal Endgame Machine',
    mutualDefense: 16,
    passedPawnEndgame: 30,
    openFileRook: 22,
    bishopPair: 30,
  },
  'bot-petrosian': {
    label: 'Iron Tiger Prophylaxis',
    arkFortress: 24,
    mutualDefense: 22,
    knightOutpost: 18,
    kingAttack: 2,
  },
  'bot-magnus': {
    label: 'Endgame Squeeze',
    passedPawnEndgame: 32,
    openFileRook: 22,
    bishopPair: 30,
    mutualDefense: 14,
  },
  'bot-fischer': {
    label: 'Crystal Concrete Clarity',
    centerControl: 18,
    bishopPair: 34,
    kingAttack: 18,
    openFileRook: 20,
  },
  'bot-kasparov': {
    label: 'Dynamic Kingside Storm',
    kingAttack: 24,
    centerControl: 18,
    openFileRook: 22,
    knightOutpost: 18,
  },
  'bot-sun-tzu': {
    label: 'Art of Flanking & Tempo',
    bishopPair: 30,
    knightOutpost: 20,
    centerControl: 18,
    arkFortress: 14,
  },
  'bot-chanakya': {
    label: 'Arthashastra Statecraft',
    mutualDefense: 16,
    centerControl: 18,
    passedPawnEndgame: 24,
    knightOutpost: 18,
  },
  'bot-al-suli': {
    label: 'Classical Mansubat Mastery',
    knightOutpost: 24,
    openFileRook: 24,
    passedPawnEndgame: 26,
    mutualDefense: 16,
  },
  'bot-saladin': {
    label: 'Chivalrous Encirclement',
    knightOutpost: 22,
    bishopPair: 28,
    kingAttack: 16,
    arkFortress: 14,
  },
  'bot-harriet-tubman': {
    label: 'Silent Dark-Square Rescue',
    knightOutpost: 26,
    mutualDefense: 18,
    passedPawnEndgame: 20,
  },
  'bot-malcolm-x': {
    label: 'Direct Central Challenge',
    centerControl: 22,
    openFileRook: 22,
    kingAttack: 18,
  },
  'bot-mlk': {
    label: 'Beloved Community Structure',
    mutualDefense: 20,
    arkFortress: 18,
    passedPawnEndgame: 24,
  },
  'bot-gandhi': {
    label: 'Peaceful Non-Overextension',
    arkFortress: 22,
    mutualDefense: 22,
    kingAttack: 0,
    passedPawnEndgame: 20,
  },
  'bot-buddha': {
    label: 'The Middle Way',
    mutualDefense: 20,
    arkFortress: 18,
    bishopPair: 28,
    passedPawnEndgame: 22,
    kingAttack: 2,
  },
  'bot-krishna': {
    label: 'Chaturanga Grand Strategy',
    bishopPair: 32,
    knightOutpost: 24,
    openFileRook: 22,
    kingAttack: 18,
  },
  'bot-arjuna': {
    label: 'Focused Diagonal Arrow',
    bishopPair: 34,
    kingAttack: 20,
    centerControl: 16,
  },
  'bot-guru-gobind-singh': {
    label: 'Saint-Soldier Courage',
    kingAttack: 20,
    openFileRook: 20,
    mutualDefense: 16,
  },
  'bot-guru-nanak': {
    label: 'Harmonious Balance',
    mutualDefense: 20,
    arkFortress: 18,
    passedPawnEndgame: 22,
  },
  'bot-coach-tal': {
    label: 'Sacrificial Dark Forest',
    kingAttack: 28,
    knightOutpost: 22,
    openFileRook: 20,
    sacrificeTolerance: 55,
  },
  'bot-coach-rosen': {
    label: 'Stafford & Sneaky Traps',
    knightOutpost: 20,
    kingAttack: 16,
    earlyQueen: 8,
    openingLines: ROSEN_TRAP_OPENING,
  },
  'bot-coach-morphy': {
    label: 'Romantic Open-File Assault',
    kingAttack: 24,
    openFileRook: 26,
    bishopPair: 30,
    centerControl: 18,
  },
  'bot-coach-mamedyarov': {
    label: 'Wing Storm & Firepower',
    kingAttack: 22,
    earlyQueen: 10,
    sacrificeTolerance: 35,
  },
  'bot-coach-kasparov': {
    label: 'Dynamic Kingside Initiative',
    kingAttack: 24,
    centerControl: 18,
    openFileRook: 22,
    knightOutpost: 18,
  },
  'bot-coach-judit': {
    label: 'Fearless King Hunts',
    kingAttack: 26,
    bishopPair: 28,
    sacrificeTolerance: 40,
  },
  'bot-coach-hikaru': {
    label: 'Speed Tactics & Juicers',
    knightOutpost: 22,
    kingAttack: 18,
    centerControl: 14,
  },
  'bot-coach-fischer': {
    label: 'Concrete Crystal Precision',
    centerControl: 18,
    bishopPair: 34,
    kingAttack: 18,
    openFileRook: 20,
  },
  'bot-coach-david-king': {
    label: 'Sling-Shot Precision',
    bishopPair: 30,
    knightOutpost: 22,
    kingAttack: 18,
    openingLines: KING_DAVID_OPENING,
  },
  'bot-coach-noah': {
    label: 'The Ark Fortress',
    arkFortress: 22,
    mutualDefense: 18,
    kingAttack: 2,
    earlyQueen: -25,
    openingLines: NOAH_ARK_OPENING,
  },
  'bot-coach-petrosian': {
    label: 'Iron Tiger Prophylaxis',
    arkFortress: 24,
    mutualDefense: 22,
    knightOutpost: 18,
    kingAttack: 2,
  },
  'bot-coach-mandela': {
    label: 'Long Walk Endgame Fortress',
    mutualDefense: 16,
    arkFortress: 16,
    passedPawnEndgame: 28,
    openFileRook: 18,
    openingLines: MANDELA_OPENING,
  },
  'bot-coach-gandhi': {
    label: 'Calm Non-Overextension',
    arkFortress: 22,
    mutualDefense: 22,
    kingAttack: 0,
    passedPawnEndgame: 20,
  },
  'bot-coach-magnus': {
    label: 'The Endgame Squeeze',
    passedPawnEndgame: 32,
    openFileRook: 22,
    bishopPair: 30,
    mutualDefense: 14,
  },
  'bot-coach-capablanca': {
    label: 'Crystal Endgame Clarity',
    mutualDefense: 16,
    passedPawnEndgame: 30,
    openFileRook: 22,
    bishopPair: 30,
  },
  'bot-coach-danya': {
    label: 'Outposts & Prophylaxis',
    knightOutpost: 26,
    mutualDefense: 16,
    centerControl: 14,
  },
  'bot-coach-anand': {
    label: 'Lightning Intuition & Bishops',
    bishopPair: 34,
    centerControl: 16,
    kingAttack: 14,
  },
  'bot-coach-sun-tzu': {
    label: 'Flanking & Indirect Tempo',
    bishopPair: 30,
    knightOutpost: 20,
    centerControl: 18,
    arkFortress: 14,
  },
  'bot-coach-al-suli': {
    label: 'Classical Mansubat Mastery',
    knightOutpost: 24,
    openFileRook: 24,
    passedPawnEndgame: 26,
    mutualDefense: 16,
  },
  'bot-coach-buddha': {
    label: 'The Middle Way Balance',
    mutualDefense: 20,
    arkFortress: 18,
    bishopPair: 28,
    passedPawnEndgame: 22,
    kingAttack: 2,
  },
  'bot-coach-krishna': {
    label: 'Chaturanga Grand Strategy',
    bishopPair: 32,
    knightOutpost: 24,
    openFileRook: 22,
    kingAttack: 18,
  },
  'bot-scaredy-cat': {
    label: 'Cautious Retreating Paws',
    arkFortress: 24,
    mutualDefense: 22,
    kingAttack: 0,
    earlyQueen: -26,
  },
  'bot-catspaw': {
    label: 'Pouncing Bishop Traps',
    bishopPair: 28,
    kingAttack: 14,
    earlyQueen: 6,
    openingLines: MITTENS_OPENING,
  },
  'bot-angry-cat': {
    label: 'Hissing Flank Attacks',
    kingAttack: 24,
    earlyQueen: 14,
    sacrificeTolerance: 30,
  },
  'bot-mr-grumpers': {
    label: 'Grumpy Old-School Grind',
    mutualDefense: 18,
    arkFortress: 18,
    passedPawnEndgame: 28,
    earlyQueen: -22,
  },
  'bot-agatha': {
    label: 'Mystery Counter-Tactics',
    knightOutpost: 24,
    openFileRook: 20,
    mutualDefense: 16,
    passedPawnEndgame: 22,
  },
  'bot-coach-anna': {
    label: 'Cow Opening & Active Swarms',
    knightOutpost: 24,
    kingAttack: 18,
    bishopPair: 26,
  },
  'bot-coach-rudolf': {
    label: 'Endgame Joy & King Safety',
    bishopPair: 28,
    mutualDefense: 20,
    passedPawnEndgame: 24,
  },
  'bot-coach-chessbrah': {
    label: 'Building Habits & Gambits',
    centerControl: 18,
    openFileRook: 24,
    sacrificeTolerance: 22,
    kingAttack: 18,
  },
  'bot-coach-hess': {
    label: 'Prophylaxis & Deep Calculation',
    centerControl: 20,
    openFileRook: 22,
    passedPawnEndgame: 24,
  },
  'bot-coach-giri': {
    label: 'Iron Opening Theory & Counterplay',
    arkFortress: 22,
    mutualDefense: 20,
    bishopPair: 28,
    passedPawnEndgame: 22,
  },
  'bot-coach-dina': {
    label: 'Sharp Practical Tactics',
    kingAttack: 22,
    earlyQueen: 10,
    bishopPair: 26,
  },
  'bot-coach-vidit': {
    label: 'Solid Dynamic Counterplay',
    centerControl: 18,
    openFileRook: 22,
    knightOutpost: 20,
    passedPawnEndgame: 24,
  },
  'bot-coach-bok': {
    label: 'Endgame Craft & Pawn Tension',
    mutualDefense: 18,
    knightOutpost: 22,
    passedPawnEndgame: 28,
  },
  'bot-nikola': {
    label: '2500 GM Gatekeeper',
    centerControl: 16,
    passedPawnEndgame: 26,
    openFileRook: 22,
    bishopPair: 28,
  },
  'bot-coach-david': {
    label: 'Coach David Fundamentals',
    centerControl: 16,
    mutualDefense: 14,
    arkFortress: 12,
    earlyQueen: -18,
  },
  'bot-coach-sloane': {
    label: 'Structured London Clamp',
    arkFortress: 18,
    mutualDefense: 18,
    centerControl: 16,
    openFileRook: 16,
  },
  'bot-coach-calvin': {
    label: 'Pattern & Fork Hunter',
    knightOutpost: 22,
    kingAttack: 14,
    earlyQueen: 4,
  },
  'bot-coach-ruben': {
    label: 'Smooth Positional Flow',
    openFileRook: 22,
    bishopPair: 26,
    mutualDefense: 14,
  },
  'bot-coach-drcan': {
    label: 'Scientific Endgame Method',
    passedPawnEndgame: 30,
    openFileRook: 24,
    centerControl: 14,
  },
  'bot-coach-canty': {
    label: 'Canty Energy & Tactics',
    kingAttack: 22,
    openFileRook: 20,
    sacrificeTolerance: 24,
  },
  'bot-coach-tania': {
    label: 'Sharp Central Counterplay',
    centerControl: 20,
    kingAttack: 18,
    bishopPair: 28,
  },
  'bot-coach-botez': {
    label: 'Sharp Tactical Brawl',
    kingAttack: 20,
    earlyQueen: 8,
    sacrificeTolerance: 22,
  },
  'bot-coach-mae': {
    label: 'Clear Board Visualization',
    mutualDefense: 18,
    bishopPair: 26,
    arkFortress: 14,
  },
  'bot-coach-dante': {
    label: 'Dynamic Wing Surge',
    kingAttack: 22,
    knightOutpost: 20,
    openFileRook: 18,
  },
  'bot-coach-nadia': {
    label: 'Steady Pawn & Rook Craft',
    mutualDefense: 20,
    arkFortress: 18,
    openFileRook: 18,
  },
  'bot-coach-david-howell': {
    label: 'British Classical Harmony',
    centerControl: 16,
    bishopPair: 30,
    passedPawnEndgame: 24,
  },
  'bot-coach-augustine': {
    label: 'Confessions Classical Patience',
    mutualDefense: 18,
    arkFortress: 16,
    passedPawnEndgame: 20,
  },
  'bot-coach-pastor': {
    label: 'Warm Fellowship Classical',
    mutualDefense: 16,
    arkFortress: 14,
    centerControl: 12,
  },
};

export function getPlaystyleWeights(
  botId?: string,
  personality: BotPersonality = 'positional',
): PlaystyleWeights {
  const base: PlaystyleWeights = {
    ...DEFAULT_WEIGHTS,
    kingAttack: personality === 'aggressive' ? 16 : personality === 'chaotic' ? 14 : 6,
    arkFortress: personality === 'positional' ? 12 : 4,
    mutualDefense: personality === 'positional' ? 12 : 6,
    sacrificeTolerance: personality === 'aggressive' ? 18 : personality === 'chaotic' ? 24 : 0,
  };
  if (botId && STYLE_MAP[botId]) {
    return {...base, ...STYLE_MAP[botId]};
  }
  return base;
}

export function getCharacterBookMove(
  chess: Chess,
  botId?: string,
): Move | null {
  if (!botId) return null;
  const spec = STYLE_MAP[botId]?.openingLines;
  if (!spec) return null;
  const key = chess.fen().split(' ').slice(0, 2).join(' ');
  const candidates = spec[key];
  if (!candidates || candidates.length === 0) return null;
  const legal = chess.moves({verbose: true});
  for (const san of candidates) {
    const match = legal.find((m) => m.san === san);
    if (match) return match;
  }
  return null;
}

/**
 * Character-specific evaluation offset in centipawns (from White's perspective).
 * Lightweight enough to execute inside alpha-beta/quiescence without lag.
 */
export function evaluateCharacterBias(
  chess: Chess,
  weights: PlaystyleWeights,
): number {
  const board = chess.board();
  let whiteBias = 0;
  let blackBias = 0;

  let wBishops = 0;
  let bBishops = 0;
  let wNonPawnMat = 0;
  let bNonPawnMat = 0;
  let wKingPos: {r: number; f: number} | null = null;
  let bKingPos: {r: number; f: number} | null = null;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      if (p.type === 'k') {
        if (p.color === 'w') wKingPos = {r, f};
        else bKingPos = {r, f};
      } else if (p.type !== 'p') {
        const val = p.type === 'q' ? 9 : p.type === 'r' ? 5 : 3;
        if (p.color === 'w') wNonPawnMat += val;
        else bNonPawnMat += val;
      }
      if (p.type === 'b') {
        if (p.color === 'w') wBishops++;
        else bBishops++;
      }

      // Center control (d4/e4/d5/e5 and extended center)
      if (r >= 2 && r <= 5 && f >= 2 && f <= 5) {
        const centralMult = r >= 3 && r <= 4 && f >= 3 && f <= 4 ? 1.5 : 0.7;
        const pts = Math.round(weights.centerControl * centralMult);
        if (p.color === 'w') whiteBias += pts;
        else blackBias += pts;
      }

      // Knight outposts on opponent's half protected by friendly pawn
      if (p.type === 'n') {
        if (p.color === 'w' && r <= 4 && r >= 2) {
          const leftPawn = r + 1 < 8 && f - 1 >= 0 ? board[r + 1][f - 1] : null;
          const rightPawn = r + 1 < 8 && f + 1 < 8 ? board[r + 1][f + 1] : null;
          if (
            (leftPawn?.type === 'p' && leftPawn.color === 'w') ||
            (rightPawn?.type === 'p' && rightPawn.color === 'w')
          ) {
            whiteBias += weights.knightOutpost;
          }
        } else if (p.color === 'b' && r >= 3 && r <= 5) {
          const leftPawn = r - 1 >= 0 && f - 1 >= 0 ? board[r - 1][f - 1] : null;
          const rightPawn = r - 1 >= 0 && f + 1 < 8 ? board[r - 1][f + 1] : null;
          if (
            (leftPawn?.type === 'p' && leftPawn.color === 'b') ||
            (rightPawn?.type === 'p' && rightPawn.color === 'b')
          ) {
            blackBias += weights.knightOutpost;
          }
        }
      }

      // Open / semi-open files for Rooks
      if (p.type === 'r') {
        let ownPawnsOnFile = 0;
        let oppPawnsOnFile = 0;
        for (let rr = 0; rr < 8; rr++) {
          const fp = board[rr][f];
          if (fp?.type === 'p') {
            if (fp.color === p.color) ownPawnsOnFile++;
            else oppPawnsOnFile++;
          }
        }
        if (ownPawnsOnFile === 0) {
          const bonus = oppPawnsOnFile === 0 ? weights.openFileRook : Math.round(weights.openFileRook * 0.6);
          if (p.color === 'w') whiteBias += bonus;
          else blackBias += bonus;
        }
      }

      // Mutual pawn defense & fortress cohesion
      if (p.type === 'p') {
        const supRow = p.color === 'w' ? r + 1 : r - 1;
        let supported = false;
        if (supRow >= 0 && supRow < 8) {
          if (f - 1 >= 0 && board[supRow][f - 1]?.type === 'p' && board[supRow][f - 1]?.color === p.color) {
            supported = true;
          }
          if (f + 1 < 8 && board[supRow][f + 1]?.type === 'p' && board[supRow][f + 1]?.color === p.color) {
            supported = true;
          }
        }
        if (supported) {
          if (p.color === 'w') whiteBias += Math.round(weights.mutualDefense * 0.65);
          else blackBias += Math.round(weights.mutualDefense * 0.65);
        }
      }

      // Early queen activation bonus/penalty when minor pieces remain undeveloped
      if (p.type === 'q') {
        const movedForward = p.color === 'w' ? r <= 5 : r >= 2;
        if (movedForward) {
          if (p.color === 'w') whiteBias += weights.earlyQueen;
          else blackBias += weights.earlyQueen;
        }
      }
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) whiteBias += weights.bishopPair;
  if (bBishops >= 2) blackBias += weights.bishopPair;

  // Ark Fortress: pawn shield around castled/sheltered king
  if (wKingPos && (wKingPos.r === 7 || wKingPos.r === 6)) {
    for (let df = -1; df <= 1; df++) {
      const ff = wKingPos.f + df;
      const rr = Math.max(0, wKingPos.r - 1);
      if (ff >= 0 && ff < 8 && board[rr][ff]?.type === 'p' && board[rr][ff]?.color === 'w') {
        whiteBias += Math.round(weights.arkFortress * 0.6);
      }
    }
  }
  if (bKingPos && (bKingPos.r === 0 || bKingPos.r === 1)) {
    for (let df = -1; df <= 1; df++) {
      const ff = bKingPos.f + df;
      const rr = Math.min(7, bKingPos.r + 1);
      if (ff >= 0 && ff < 8 && board[rr][ff]?.type === 'p' && board[rr][ff]?.color === 'b') {
        blackBias += Math.round(weights.arkFortress * 0.6);
      }
    }
  }

  // Endgame passed-pawn & active king bonus (when material drops below 16 pts each)
  const isEndgame = wNonPawnMat <= 15 && bNonPawnMat <= 15;
  if (isEndgame) {
    for (let r = 1; r <= 6; r++) {
      for (let f = 0; f < 8; f++) {
        const p = board[r][f];
        if (!p || p.type !== 'p') continue;
        if (p.color === 'w') {
          whiteBias += (7 - r) * Math.round(weights.passedPawnEndgame * 0.35);
        } else {
          blackBias += r * Math.round(weights.passedPawnEndgame * 0.35);
        }
      }
    }
  }

  // King attack: reward minor/major pieces approaching enemy king
  if (weights.kingAttack > 8) {
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p: {type: PieceSymbol; color: 'w' | 'b'} | null = board[r][f];
        if (!p || p.type === 'p' || p.type === 'k') continue;
        if (p.color === 'w' && bKingPos) {
          const dist = Math.abs(r - bKingPos.r) + Math.abs(f - bKingPos.f);
          if (dist <= 4) whiteBias += Math.round((5 - dist) * (weights.kingAttack * 0.35));
        } else if (p.color === 'b' && wKingPos) {
          const dist = Math.abs(r - wKingPos.r) + Math.abs(f - wKingPos.f);
          if (dist <= 4) blackBias += Math.round((5 - dist) * (weights.kingAttack * 0.35));
        }
      }
    }
  }

  return whiteBias - blackBias;
}
