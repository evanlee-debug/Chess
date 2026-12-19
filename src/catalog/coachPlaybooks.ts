export type CoachStyleCategory =
  | 'attacking'
  | 'positional'
  | 'tactical'
  | 'beginner';

export interface CoachPlaybook {
  botId: string;
  styleCategory: CoachStyleCategory;
  styleName: string;
  signatureOpenings: string[];
  goldenRules: string[];
  praiseNote: string;
  trainingTitle: string;
  trainingFen: string;
  trainingOrientation: 'w' | 'b';
}

export const COACH_STYLE_CATEGORIES: Array<{
  id: 'all' | CoachStyleCategory;
  label: string;
}> = [
  {id: 'all', label: 'All Coaches'},
  {id: 'attacking', label: 'Attacking'},
  {id: 'tactical', label: 'Tactical'},
  {id: 'positional', label: 'Positional'},
  {id: 'beginner', label: 'Beginner Friendly'},
];

export const COACH_PLAYBOOKS: Record<string, CoachPlaybook> = {
  'bot-coach-witty': {
    botId: 'bot-coach-witty',
    styleCategory: 'attacking',
    styleName: 'Alien Gambit Attack',
    signatureOpenings: ['Alien Gambit', 'Caro-Kann Sacrifice', 'Fried Liver'],
    goldenRules: [
      'Look for forcing sacrifices against an uncastled king on f7.',
      'Bring knights and bishops out with tempo before pushing side pawns.',
      'Calculate checks, captures, and king escape squares first.',
    ],
    praiseNote: 'Pure cosmic attacking instinct—keep the pressure rolling!',
    trainingTitle: 'Alien Gambit Setup',
    trainingFen: 'r1bqkb1r/pp2pppp/2p2n2/6N1/3PN3/8/PPP2PPP/R1BQKB1R w KQkq - 1 6',
    trainingOrientation: 'w',
  },
  'bot-coach-levy': {
    botId: 'bot-coach-levy',
    styleCategory: 'tactical',
    styleName: 'Danger Levels & Open Rooks',
    signatureOpenings: ['Vienna Game', 'Caro-Kann Defense', 'London System'],
    goldenRules: [
      'Scan checks, captures, and attacks every single turn.',
      'Place rooks on open or half-open central files immediately.',
      'Check if you can counter-attack a bigger piece before defending.',
    ],
    praiseNote: 'Clean danger-level vision—that rook belongs right in the fight!',
    trainingTitle: 'Vienna Attack',
    trainingFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 3',
    trainingOrientation: 'w',
  },
  'bot-coach-maurice': {
    botId: 'bot-coach-maurice',
    styleCategory: 'tactical',
    styleName: 'Grandmaster Calculation',
    signatureOpenings: ['Sicilian Defense', 'King’s Indian', 'Queen’s Gambit'],
    goldenRules: [
      'Always ask "and then what?" after your candidate move.',
      'Activate your king once queens leave the board.',
      'Spot undefended pieces—tactics grow out of loose harmony.',
    ],
    praiseNote: 'Grandmaster-level precision right when it mattered most!',
    trainingTitle: 'Central Breakthrough',
    trainingFen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2NP1/PP2PPBP/R1BQ1RK1 w - - 0 9',
    trainingOrientation: 'w',
  },
  'bot-coach-tania': {
    botId: 'bot-coach-tania',
    styleCategory: 'positional',
    styleName: 'Dynamic Initiative',
    signatureOpenings: ['Italian Game', 'Nimzo-Indian', 'Ruy Lopez'],
    goldenRules: [
      'Improve your worst-placed piece before forcing trades.',
      'Seize open diagonals for your bishop pair.',
      'Balance central pawn control with safe kingside castling.',
    ],
    praiseNote: 'Effortless harmony and active piece play!',
    trainingTitle: 'Italian Harmony',
    trainingFen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    trainingOrientation: 'w',
  },
  'bot-coach-claire': {
    botId: 'bot-coach-claire',
    styleCategory: 'attacking',
    styleName: 'Fearless Wing Attack',
    signatureOpenings: ['Scandinavian Defense', 'Queen’s Gambit', 'King’s Gambit'],
    goldenRules: [
      'Fight actively for the initiative on move one.',
      'Check that your queen always has a safe retreat square.',
      'Castle early so your rooks join the attack together.',
    ],
    praiseNote: 'Bold attacking energy—and zero hanging queens!',
    trainingTitle: 'Scandinavian Counterplay',
    trainingFen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2',
    trainingOrientation: 'w',
  },
  'bot-coach-jesus': {
    botId: 'bot-coach-jesus',
    styleCategory: 'beginner',
    styleName: 'Patient Foundations',
    signatureOpenings: ['Italian Game', 'London System', 'Queen’s Pawn'],
    goldenRules: [
      'Protect your king early with castling before attacking.',
      'Let every piece work together peacefully in the center.',
      'Pause after mistakes—patience turns tough positions around.',
    ],
    praiseNote: 'Thoughtful, peaceful, and strong play!',
    trainingTitle: 'Safe Foundation',
    trainingFen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2',
    trainingOrientation: 'w',
  },
  'bot-coach-augustine': {
    botId: 'bot-coach-augustine',
    styleCategory: 'positional',
    styleName: 'Reflective Structure',
    signatureOpenings: ['Queen’s Gambit Declined', 'French Defense', 'Caro-Kann'],
    goldenRules: [
      'Avoid creating weak backward pawns unnecessarily.',
      'Verify what squares a piece stops defending before moving it.',
      'Stay calm in closed centers and prepare timely pawn breaks.',
    ],
    praiseNote: 'Ordered, wise, and rock-solid positioning!',
    trainingTitle: 'Solid Structure',
    trainingFen: 'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 4',
    trainingOrientation: 'w',
  },
  'bot-coach-pastor': {
    botId: 'bot-coach-pastor',
    styleCategory: 'beginner',
    styleName: 'Friendly Fundamentals',
    signatureOpenings: ['Four Knights', 'Italian Game', 'London System'],
    goldenRules: [
      'Put a pawn in the center on move one or two.',
      'Bring knights out before bishops, and castle by move 10.',
      'Check if your opponent’s last move is attacking anything.',
    ],
    praiseNote: 'Right on track—textbook chess habits!',
    trainingTitle: 'Opening Habits',
    trainingFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 4',
    trainingOrientation: 'w',
  },
};
