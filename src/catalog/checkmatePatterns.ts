import {Chess, type PieceSymbol, type Square} from 'chess.js';

export type MatingPieceType = 'q' | 'r' | 'b' | 'n' | 'p' | 'k';

export interface CheckmatePattern {
  id: string;
  name: string;
  piece: MatingPieceType;
  category: string;
  fen: string;
  winningSan: string;
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  explanation: string;
}

export interface ActiveCheckmateChallenge {
  id: string;
  patternId: string;
  name: string;
  piece: MatingPieceType;
  category: string;
  fen: string;
  colorToMate: 'w' | 'b';
  winningSan: string;
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  explanation: string;
  perspectiveLabel: string;
}

export const PIECE_MATE_GUIDES: Record<
  MatingPieceType,
  {
    name: string;
    piece: MatingPieceType;
    headline: string;
    steps: string[];
    bestPartners: string;
    watchOut: string;
  }
> = {
  q: {
    name: 'Queen',
    piece: 'q',
    headline: 'Close in gently with helper protection—never let the King step away!',
    steps: [
      'Use a King, Pawn, Bishop, Knight, or Rook to protect the Queen square right in front of the enemy King ("Kiss of Death").',
      'Watch out for corner boxes: place your Queen a Knight-jump away while pushing the enemy King to the edge.',
      'Combine with a Bishop or Rook along adjacent diagonals/files to trigger Dovetail, Anastasia, or Back-Rank mates.',
    ],
    bestPartners: 'King, Pawn, Bishop, or Knight guarding the contact square.',
    watchOut: 'Never accidentally stalemate by taking away every move without giving check!',
  },
  r: {
    name: 'Rook',
    piece: 'r',
    headline: 'Cut off ranks/files like shrinking walls, then deliver the final blow.',
    steps: [
      'Keep the enemy King trapped on the edge rank (or corner) using Pawns, your King in Opposition, or a Knight.',
      'Coordinate two Rooks on adjacent ranks for the unstoppable Ladder / Lawnmower Checkmate.',
      'Guard open corner squares with a Bishop or Knight for Arabian, Hook, and Anastasia Mates.',
    ],
    bestPartners: 'Your own King (Opposition), second Rook (Ladder), or Knight (Arabian/Anastasia).',
    watchOut: 'Beware moving your King onto the Rook’s line and blocking your own mate!',
  },
  b: {
    name: 'Bishop',
    piece: 'b',
    headline: 'Criss-cross long open diagonals like laser beams into the corner.',
    steps: [
      'Trap the enemy King against a corner or behind its own pawns using a Knight, Rook, or second Bishop (Boden’s Mate).',
      'Look for long diagonal checks when the King’s side squares are blocked by its own army.',
      'Don’t forget underpromotions to a Bishop when a Queen promotion would stalemate!',
    ],
    bestPartners: 'Second Bishop (Twin/Boden’s), Rook guarding edge files, or Knight.',
    watchOut: 'A single Bishop controls only half the squares on the board—make sure your helpers cover the opposite color!',
  },
  n: {
    name: 'Knight',
    piece: 'n',
    headline: 'Leap over blocking defenders for Smothered & Corner Mates.',
    steps: [
      'Wait until the enemy King is hemmed in by its own Rook or Pawns (classic Philidor Smothered Mate).',
      'Notice how Knights cover adjacent escape squares while delivering an unblockable check.',
      'Remember: checks from a Knight CANNOT be blocked—the King must move or capture the Knight!',
    ],
    bestPartners: 'Self-blocking enemy pawns/rooks, Queen decoys, or a Rook sealing escape files.',
    watchOut: 'Knights cannot lose a tempo easily—calculate escape squares carefully before jumping!',
  },
  p: {
    name: 'Pawn',
    piece: 'p',
    headline: 'Humblest hero on the board—close out Kings with Pawn & En Passant Mates!',
    steps: [
      'Walk the enemy King toward the edge or lock them in a pawn cage with Queen/Rook/Bishop support.',
      'Remember Pawn Promotions (8th rank) and even rare En Passant captures can finish in immediate checkmate!',
      'Keep Pawns guarded diagonally behind as they march onto the fatal checking square.',
    ],
    bestPartners: 'King in Opposition, Rook cutting off the back rank, or Bishop guarding flight squares.',
    watchOut: 'Pawns only move forward—once pushed past a square, they can never defend backward!',
  },
  k: {
    name: 'King (Discovered)',
    piece: 'k',
    headline: 'Even the King can deliver checkmate by stepping aside for a Discovered Mate!',
    steps: [
      'Notice when your King stands between a friendly Rook, Bishop, or Queen and the enemy King.',
      'Step your King onto a square that takes away the enemy King’s last flight square while unleashing the hidden battery!',
      'Castling O-O or O-O-O can also unexpectedly swing the Rook straight into checkmate!',
    ],
    bestPartners: 'Rook or Bishop hiding directly behind your King on an open file or diagonal.',
    watchOut: 'Double check that your King does not step into an enemy check or leave an escape square open!',
  },
};

export const CURATED_CHECKMATE_PATTERNS: CheckmatePattern[] = [
  {
    id: 'pat-q-kiss-king',
    name: 'Kiss of Death (King Supported)',
    piece: 'q',
    category: 'Queen Contact Mate',
    fen: '4k3/8/4K3/6Q1/8/8/8/8 w - - 0 1',
    winningSan: 'Qe7#',
    from: 'g5',
    to: 'e7',
    explanation: 'Your King on e6 guards e7 directly so Qe7# covers every single square around the Black King!',
  },
  {
    id: 'pat-q-fools',
    name: 'Scholar’s / Diagonal Edge Mate',
    piece: 'q',
    category: 'Queen Opening Strike',
    fen: 'rnbqkbnr/ppppp2p/5p2/6p1/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3',
    winningSan: 'Qh5#',
    from: 'd1',
    to: 'h5',
    explanation: 'Weakening f7/g5 lets your Queen slice straight down d1–h5 for instant opening checkmate!',
  },
  {
    id: 'pat-q-dovetail',
    name: 'Dovetail (Cozio) Mate',
    piece: 'q',
    category: 'Queen Pattern',
    fen: '3r1b2/4k3/8/5P2/2Q5/8/8/6K1 w - - 0 1',
    winningSan: 'Qe6#',
    from: 'c4',
    to: 'e6',
    explanation: 'Black’s own Rook and Bishop form the dovetail wings behind e7 while your f5 pawn guards Qe6#.',
  },
  {
    id: 'pat-q-swallow',
    name: 'Swallow’s Tail (Guéridon) Mate',
    piece: 'q',
    category: 'Queen Pattern',
    fen: '3r1r2/4k3/8/4R3/2Q5/8/8/6K1 w - - 0 1',
    winningSan: 'Qe6#',
    from: 'c4',
    to: 'e6',
    explanation: 'Two Rooks flank the enemy King backward while Re5 defends Qe6#.',
  },
  {
    id: 'pat-q-backrank',
    name: 'Queen Back-Rank Execution',
    piece: 'q',
    category: 'Back Rank',
    fen: '6k1/5ppp/8/8/8/4Q3/5PPP/6K1 w - - 0 1',
    winningSan: 'Qe8#',
    from: 'e3',
    to: 'e8',
    explanation: 'Without an escape square (luft), the back rank falls immediately to Qe8#.',
  },
  {
    id: 'pat-q-corner-battery',
    name: 'Queen + Bishop Corner Battery',
    piece: 'q',
    category: 'Battery Mate',
    fen: '6rk/5ppp/8/8/7Q/8/8/1B4K1 w - - 0 1',
    winningSan: 'Qxh7#',
    from: 'h4',
    to: 'h7',
    explanation: 'The b1 Bishop aims straight up b1–h7 while Rg8/g7 lock the corner so Qxh7# is instant checkmate!',
  },
  {
    id: 'pat-q-epaulette',
    name: 'Epaulette Mate',
    piece: 'q',
    category: 'Queen Pattern',
    fen: '3rkr2/3p1p2/8/8/5Q2/8/8/6K1 w - - 0 1',
    winningSan: 'Qe5#',
    from: 'f4',
    to: 'e5',
    explanation: 'Two friendly Rooks sit like shoulder epaulettes on d8 and f8, trapping the Black King right in front of Qe5#!',
  },
  {
    id: 'pat-r-backrank',
    name: 'Classic Rook Back-Rank Mate',
    piece: 'r',
    category: 'Back Rank',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    winningSan: 'Rd8#',
    from: 'd1',
    to: 'd8',
    explanation: 'The Black pawns trap their own King on rank 8 for a timeless Rook back-rank finish.',
  },
  {
    id: 'pat-r-ladder',
    name: 'Twin-Rook Ladder (Lawnmower)',
    piece: 'r',
    category: 'Rook Endgame',
    fen: '4k3/1R6/8/8/8/8/R7/6K1 w - - 0 1',
    winningSan: 'Ra8#',
    from: 'a2',
    to: 'a8',
    explanation: 'One Rook seals the 7th rank while the second leaps up to the 8th rank for checkmate.',
  },
  {
    id: 'pat-r-opposition',
    name: 'King Opposition + Rook Box Mate',
    piece: 'r',
    category: 'Rook Endgame',
    fen: '4k3/8/4K3/8/8/8/R7/8 w - - 0 1',
    winningSan: 'Ra8#',
    from: 'a2',
    to: 'a8',
    explanation: 'Your King stands in direct Opposition on e6, sealing d7, e7, and f7 for Ra8#!',
  },
  {
    id: 'pat-r-arabian',
    name: 'Arabian Checkmate',
    piece: 'r',
    category: 'Rook + Knight',
    fen: '7k/7p/5N2/8/8/8/6R1/6K1 w - - 0 1',
    winningSan: 'Rg8#',
    from: 'g2',
    to: 'g8',
    explanation: 'The Knight on f6 protects g8 and blocks h7/g8 escapes so Rg8# traps the cornered King.',
  },
  {
    id: 'pat-r-anastasia',
    name: 'Anastasia’s Mate',
    piece: 'r',
    category: 'Rook + Knight',
    fen: '7k/4N1pp/6P1/8/8/7R/8/6K1 w - - 0 1',
    winningSan: 'Rxh7#',
    from: 'h3',
    to: 'h7',
    explanation: 'The e7 Knight cuts off g8 and g6 while the g6 pawn guards Rxh7# along the open h-file!',
  },
  {
    id: 'pat-r-blind-swine',
    name: 'Blind Swine (Seventh-Rank) Mate',
    piece: 'r',
    category: 'Twin Rooks',
    fen: '5nkr/4R3/8/8/8/8/6R1/6K1 w - - 0 1',
    winningSan: 'Rgg7#',
    from: 'g2',
    to: 'g7',
    explanation: 'Re7 backs up Rgg7# along the 7th rank while Black’s f8 Knight and h8 Rook box in the King!',
  },
  {
    id: 'pat-r-hook',
    name: 'Hook Mate',
    piece: 'r',
    category: 'Rook + Knight + Pawn',
    fen: '6rk/5ppp/5N2/4P3/8/8/7R/6K1 w - - 0 1',
    winningSan: 'Rxh7#',
    from: 'h2',
    to: 'h7',
    explanation: 'Pawn guards Knight (e5→f6), Knight guards Rook (f6→h7), and Rook mates!',
  },
  {
    id: 'pat-b-bodens',
    name: 'Boden’s Twin-Bishop Criss-Cross',
    piece: 'b',
    category: 'Twin Bishops',
    fen: '2kr4/3p4/8/8/8/6B1/8/5B1K w - - 0 1',
    winningSan: 'Ba6#',
    from: 'f1',
    to: 'a6',
    explanation: 'Bishops crisscross a6–d3 and g3–b8 cleanly while Rook/pawn block the King’s side.',
  },
  {
    id: 'pat-b-morphy',
    name: 'Morphy’s Corner Bishop + Rook Mate',
    piece: 'b',
    category: 'Bishop + Rook',
    fen: '7k/7p/8/8/8/4B3/8/6RK w - - 0 1',
    winningSan: 'Bd4#',
    from: 'e3',
    to: 'd4',
    explanation: 'Rg1 seals g8 and g7 cleanly while h7 traps the cornered King so Bd4# delivers unstoppable checkmate!',
  },
  {
    id: 'pat-b-double-bishop',
    name: 'Twin Bishops Corner Squeeze',
    piece: 'b',
    category: 'Endgame Mate',
    fen: '7k/8/6K1/8/2BB4/8/8/8 w - - 0 1',
    winningSan: 'Be5#',
    from: 'd4',
    to: 'e5',
    explanation: 'Your King on g6 locks h7 and g7 while both Bishops slice across g8 and h8 for Be5#!',
  },
  {
    id: 'pat-b-knight-guard',
    name: 'Bishop + Knight Corner Web',
    piece: 'b',
    category: 'Bishop + Knight',
    fen: '7k/4N3/7K/8/8/2B5/8/8 w - - 0 1',
    winningSan: 'Be5#',
    from: 'c3',
    to: 'e5',
    explanation: 'The e7 Knight seals g8 and g6 while your King on h6 covers g7 and h7 for a crisp long-diagonal Be5#!',
  },
  {
    id: 'pat-b-opera-helper',
    name: 'Diagonal Sniper + Back-Rank Rook',
    piece: 'b',
    category: 'Bishop + Rook',
    fen: '7k/7p/8/8/8/8/8/2B2KR1 w - - 0 1',
    winningSan: 'Bb2#',
    from: 'c1',
    to: 'b2',
    explanation: 'Rg1 guards g8 and g7 along the g-file while the h7 pawn traps Black’s King on the long a1–h8 diagonal for Bb2#!',
  },
  {
    id: 'pat-b-blind-fold',
    name: 'Blocked-Corner Bishop Strike',
    piece: 'b',
    category: 'Bishop Pattern',
    fen: '6bk/7p/7K/8/8/4B3/8/8 w - - 0 1',
    winningSan: 'Bd4#',
    from: 'e3',
    to: 'd4',
    explanation: 'Black’s own Bishop and h7 pawn seal the corner while your King guards g7—Bd4# slices down the open a1–h8 diagonal!',
  },
  {
    id: 'pat-b-pin-finish',
    name: 'Long-Range Corner Pin Mate',
    piece: 'b',
    category: 'Pin + Mate',
    fen: '6bk/7p/8/8/8/4B3/6R1/6K1 w - - 0 1',
    winningSan: 'Bd4#',
    from: 'e3',
    to: 'd4',
    explanation: 'Black’s Bishop and h7 pawn block the corner while Rg2 seals g7, setting up an unstoppable Bd4# checkmate!',
  },
  {
    id: 'pat-b-promotion-under',
    name: 'Underpromotion to Bishop Mate',
    piece: 'b',
    category: 'Special Promotion',
    fen: '5b2/4P2p/5K1k/6np/8/8/8/8 w - - 0 1',
    winningSan: 'exf8=B#',
    from: 'e7',
    to: 'f8',
    promotion: 'b',
    explanation: 'Underpromoting exf8=B# delivers an instant artistic diagonal checkmate!',
  },
  {
    id: 'pat-n-smothered',
    name: 'Philidor’s Smothered Mate',
    piece: 'n',
    category: 'Smothered Mate',
    fen: '6rk/6pp/8/4N3/8/8/8/6K1 w - - 0 1',
    winningSan: 'Nf7#',
    from: 'e5',
    to: 'f7',
    explanation: 'Black’s own Rook on g8 and g7/h7 pawns completely smother the h8 King!',
  },
  {
    id: 'pat-n-queenside-smother',
    name: 'Queenside Smothered Mate',
    piece: 'n',
    category: 'Smothered Mate',
    fen: 'kr6/pp6/8/3N4/8/8/8/6K1 w - - 0 1',
    winningSan: 'Nc7#',
    from: 'd5',
    to: 'c7',
    explanation: 'Same smothered geometry mirrored onto the queenside corner with Nc7#.',
  },
  {
    id: 'pat-n-edge-box',
    name: 'Knight + Bishop Edge Cage',
    piece: 'n',
    category: 'Knight + Bishop',
    fen: '5rk1/5p1p/8/5N2/8/8/1B6/6K1 w - - 0 1',
    winningSan: 'Ne7#',
    from: 'f5',
    to: 'e7',
    explanation: 'Your b2 Bishop seals g7 and h8 while Black’s Rook and pawns box in g8—so Ne7# delivers checkmate!',
  },
  {
    id: 'pat-n-blackburne',
    name: 'Knight + Bishop Corner Mate',
    piece: 'n',
    category: 'Knight + Bishop',
    fen: '6rk/6p1/4K3/4N3/8/8/8/1B6 w - - 0 1',
    winningSan: 'Nf7#',
    from: 'e5',
    to: 'f7',
    explanation: 'Your b1 Bishop takes away h7 while Rg8 and the g7 pawn trap the Black King inside h8 for Nf7#!',
  },
  {
    id: 'pat-n-double-check-mate',
    name: 'Double-Check Knight Mate',
    piece: 'n',
    category: 'Double Check',
    fen: '3rkr2/3p1p2/8/8/4N3/8/8/4R1K1 w - - 0 1',
    winningSan: 'Nf6#',
    from: 'e4',
    to: 'f6',
    explanation: 'Both Nf6 and Re1 give check simultaneously—double check forces a King move, and zero squares remain!',
  },
  {
    id: 'pat-n-center-web',
    name: 'Queen + Knight Corner Net',
    piece: 'n',
    category: 'Knight + Queen',
    fen: '6rk/7p/8/4N1Q1/8/8/8/6K1 w - - 0 1',
    winningSan: 'Nf7#',
    from: 'e5',
    to: 'f7',
    explanation: 'Your Queen on g5 seals the g7 escape square while Rg8 and the h7 pawn leave Black helpless against Nf7#!',
  },
  {
    id: 'pat-n-underpromotion',
    name: 'Underpromotion to Knight Mate',
    piece: 'n',
    category: 'Special Promotion',
    fen: '6br/5Ppk/6pp/8/8/8/8/6K1 w - - 0 1',
    winningSan: 'f8=N#',
    from: 'f7',
    to: 'f8',
    promotion: 'n',
    explanation: 'Promoting to a Queen fails, so f8=N# is the only promotion that checks h7 and wins on the spot!',
  },
  {
    id: 'pat-p-simple-push',
    name: 'Pawn + Opposition Edge Mate',
    piece: 'p',
    category: 'Pawn Finale',
    fen: '3bkb2/8/3PK3/8/8/8/8/8 w - - 0 1',
    winningSan: 'd7#',
    from: 'd6',
    to: 'd7',
    explanation: 'Black’s Bishops seal d8 and f8 while your King in Opposition guards d7 and f7—d7# delivers a clean pawn mate!',
  },
  {
    id: 'pat-p-capture-mate',
    name: 'Diagonal Pawn Capture Checkmate',
    piece: 'p',
    category: 'Pawn Strike',
    fen: '5bkr/5n1p/4PK2/8/8/8/8/8 w - - 0 1',
    winningSan: 'exf7#',
    from: 'e6',
    to: 'f7',
    explanation: 'Strike diagonally with exf7#—your King guards g7 while Black’s own pieces lock g8 inside!',
  },
  {
    id: 'pat-p-battery-corner',
    name: 'Pawn + Rook Corner Clamp',
    piece: 'p',
    category: 'Pawn + Rook',
    fen: '6bk/5R2/6PK/8/8/8/8/8 w - - 0 1',
    winningSan: 'g7#',
    from: 'g6',
    to: 'g7',
    explanation: 'Rf7 pins the g8/f8 squares while your King guards h7 and g7 for an unstoppable corner Pawn checkmate!',
  },
  {
    id: 'pat-p-double-pawn',
    name: 'Twin-Pawn Phalanx Mate',
    piece: 'p',
    category: 'Pawn Phalanx',
    fen: '3nkb2/8/3PPK2/8/8/8/8/8 w - - 0 1',
    winningSan: 'd7#',
    from: 'd6',
    to: 'd7',
    explanation: 'Connected pawns and your King on f6 lock down every square while d7# delivers a clean phalanx mate!',
  },
  {
    id: 'pat-p-knight-helper',
    name: 'Pawn + Knight Tight Corner Mate',
    piece: 'p',
    category: 'Pawn + Knight',
    fen: '6bk/7p/4N1P1/8/8/8/8/6K1 w - - 0 1',
    winningSan: 'g7#',
    from: 'g6',
    to: 'g7',
    explanation: 'Your e6 Knight protects the g7 pushing square while Black’s g8 Bishop and h7 pawn smother the h8 King!',
  },
  {
    id: 'pat-p-en-passant',
    name: 'En Passant Checkmate',
    piece: 'p',
    category: 'Special Rule Mate',
    fen: '5n1r/6kp/8/4Pp1K/2B5/2B5/8/8 w - f6 0 1',
    winningSan: 'exf6#',
    from: 'e5',
    to: 'f6',
    explanation: 'Black just pushed f7→f5! Capture en passant with exf6# to unleash Double-Check En Passant Checkmate!',
  },
  {
    id: 'pat-k-rook-reveal',
    name: 'King Step-Aside Rook Reveal',
    piece: 'k',
    category: 'Discovered Mate',
    fen: '7k/6p1/7K/7R/2B5/8/8/8 w - - 0 1',
    winningSan: 'Kg6#',
    from: 'h6',
    to: 'g6',
    explanation: 'Your King steps to g6 (taking away g7!) while revealing the hidden Rh5# checkmate!',
  },
  {
    id: 'pat-k-bishop-reveal',
    name: 'King Step-Aside Bishop Reveal',
    piece: 'k',
    category: 'Discovered Mate',
    fen: '7k/7p/8/8/3K4/2B5/8/6R1 w - - 0 1',
    winningSan: 'Kc5#',
    from: 'd4',
    to: 'c5',
    explanation: 'Moving your King off d4 unleashes Bc3–h8# while Rg1 seals g8 and g7!',
  },
  {
    id: 'pat-k-queen-reveal',
    name: 'King Unmasks the Queen Battery',
    piece: 'k',
    category: 'Discovered Mate',
    fen: '7k/7p/8/8/4K3/8/8/Q5R1 w - - 0 1',
    winningSan: 'Kd5#',
    from: 'e4',
    to: 'd5',
    explanation: 'Step your King aside off the long diagonal with Kd5# to unleash Qa1–h8# supported by Rg1!',
  },
  {
    id: 'pat-k-castle-kingside',
    name: 'Castling (O-O) Checkmate',
    piece: 'k',
    category: 'Castling Mate',
    fen: '4rkr1/4p1p1/8/8/8/8/8/4K2R w K - 0 1',
    winningSan: 'O-O#',
    from: 'e1',
    to: 'g1',
    explanation: 'Castle kingside (O-O#) to swing the h1 Rook onto f1, firing straight up the open f-file for checkmate!',
  },
  {
    id: 'pat-k-castle-queenside',
    name: 'Queenside Castling (O-O-O) Checkmate',
    piece: 'k',
    category: 'Castling Mate',
    fen: '2rkr3/2p1p3/8/8/8/8/8/R3K3 w Q - 0 1',
    winningSan: 'O-O-O#',
    from: 'e1',
    to: 'c1',
    explanation: 'Castle queenside (O-O-O#) to swing the a1 Rook onto d1, delivering checkmate straight down the d-file!',
  },
  {
    id: 'pat-k-corner-cage',
    name: 'King Seals the Corner File',
    piece: 'k',
    category: 'Discovered Mate',
    fen: 'k7/8/K7/4B3/8/8/8/R7 w - - 0 1',
    winningSan: 'Kb6#',
    from: 'a6',
    to: 'b6',
    explanation: 'Step from a6 to b6 to cover b7 (while Be5 covers b8) and unleash the hidden Ra1–a8# battery!',
  },
  {
    id: 'pat-k-central-reveal',
    name: 'Central King Step-Back Mate',
    piece: 'k',
    category: 'Discovered Mate',
    fen: '3rkr2/3p1p2/3PK3/8/8/8/4R3/8 w - - 0 1',
    winningSan: 'Kf6#',
    from: 'e6',
    to: 'f6',
    explanation: 'Step your King to f6 to guard e7 while unveiling the hidden Re2–e8# battery down the e-file!',
  },
];

function invertFenColors(fen: string): string {
  const [board, , castling, ep, half, full] = fen.split(' ');
  const flippedRanks = board.split('/').reverse().map((rank) =>
    rank.replace(/[a-zA-Z]/g, (ch) =>
      ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase(),
    ),
  );
  const newCastling =
    castling === '-'
      ? '-'
      : castling
          .replace(/[kqKQ]/g, (c) =>
            c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase(),
          )
          .split('')
          .sort()
          .join('');
  const newEp = ep === '-' ? '-' : `${ep[0]}${9 - Number(ep[1])}`;
  return `${flippedRanks.join('/')} b ${newCastling} ${newEp} ${half ?? '0'} ${full ?? '1'}`;
}

function mirrorSquareVertical(sq: Square): Square {
  return `${sq[0]}${9 - Number(sq[1])}` as Square;
}

function mirrorFenHorizontal(fen: string): string {
  const [board, turn, castling, ep, half, full] = fen.split(' ');
  if (castling !== '-') return fen;
  const mirroredBoard = board.split('/').map((rank) => {
    const expanded = rank.replace(/\d/g, (d) => '.'.repeat(Number(d)));
    const reversed = expanded.split('').reverse().join('');
    return reversed.replace(/\.+/g, (dots) => String(dots.length));
  });
  const mirroredEp =
    ep === '-'
      ? '-'
      : `${'hgfedcba'['abcdefgh'.indexOf(ep[0])]}${ep[1]}`;
  return `${mirroredBoard.join('/')} ${turn} ${castling} ${mirroredEp} ${half ?? '0'} ${full ?? '1'}`;
}

function mirrorSquareHorizontal(sq: Square): Square {
  const idx = 'abcdefgh'.indexOf(sq[0]);
  return `${'hgfedcba'[idx]}${sq[1]}` as Square;
}

export function instantiatePattern(
  pattern: CheckmatePattern,
  colorPref: 'random' | 'w' | 'b' = 'random',
  allowMirror = true,
): ActiveCheckmateChallenge {
  const colorToMate: 'w' | 'b' =
    colorPref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorPref;
  const doMirror = allowMirror && Math.random() < 0.45 && pattern.fen.split(' ')[2] === '-';

  let fen = pattern.fen;
  let from = pattern.from;
  let to = pattern.to;

  if (doMirror) {
    fen = mirrorFenHorizontal(fen);
    from = mirrorSquareHorizontal(from);
    to = mirrorSquareHorizontal(to);
  }

  if (colorToMate === 'b') {
    fen = invertFenColors(fen);
    from = mirrorSquareVertical(from);
    to = mirrorSquareVertical(to);
  }

  const probe = new Chess(fen);
  let winningSan = pattern.winningSan;
  try {
    const mv = probe.move({from, to, promotion: pattern.promotion});
    if (mv) winningSan = mv.san;
  } catch {
    fen = colorToMate === 'b' ? invertFenColors(pattern.fen) : pattern.fen;
    from = colorToMate === 'b' ? mirrorSquareVertical(pattern.from) : pattern.from;
    to = colorToMate === 'b' ? mirrorSquareVertical(pattern.to) : pattern.to;
  }

  return {
    id: `${pattern.id}-${colorToMate}-${doMirror ? 'm' : 'n'}-${Math.floor(Math.random() * 10000)}`,
    patternId: pattern.id,
    name: pattern.name,
    piece: pattern.piece,
    category: pattern.category,
    fen,
    colorToMate,
    winningSan,
    from,
    to,
    promotion: pattern.promotion,
    explanation: pattern.explanation,
    perspectiveLabel: `${colorToMate === 'w' ? 'White' : 'Black'} to Mate${doMirror ? ' (Mirrored)' : ''}`,
  };
}

export function getRandomCheckmateChallenge(
  pieceFilter: MatingPieceType | 'all' = 'all',
  colorPref: 'random' | 'w' | 'b' = 'random',
  _avoidDuplicates = false,
): ActiveCheckmateChallenge {
  const pool =
    pieceFilter === 'all'
      ? CURATED_CHECKMATE_PATTERNS
      : CURATED_CHECKMATE_PATTERNS.filter((p) => p.piece === pieceFilter);
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? CURATED_CHECKMATE_PATTERNS[0];
  return instantiatePattern(chosen, colorPref, true);
}

export function generateProceduralRandomCheckmate(
  pieceFilter: MatingPieceType | 'all' = 'all',
  colorPref: 'random' | 'w' | 'b' = 'random',
): ActiveCheckmateChallenge {
  const targetPiece: MatingPieceType =
    pieceFilter === 'all'
      ? (['q', 'r', 'b', 'n', 'p', 'k'] as MatingPieceType[])[Math.floor(Math.random() * 6)]
      : pieceFilter;
  const colorToMate: 'w' | 'b' =
    colorPref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorPref;
  const enemyColor: 'w' | 'b' = colorToMate === 'w' ? 'b' : 'w';

  if (targetPiece === 'q' || targetPiece === 'r') {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
    for (let attempt = 0; attempt < 25; attempt++) {
      const kFileIdx = Math.floor(Math.random() * 6) + 1;
      const edgeRank = colorToMate === 'w' ? '8' : '1';
      const shieldRank = colorToMate === 'w' ? '6' : '3';
      const rookFileIdx = (kFileIdx + 2 + Math.floor(Math.random() * 4)) % 8;
      if (Math.abs(rookFileIdx - kFileIdx) <= 1) continue;

      const c = new Chess();
      c.clear();
      const enemyK = `${files[kFileIdx]}${edgeRank}` as Square;
      const friendlyK = `${files[kFileIdx]}${shieldRank}` as Square;
      const mateFrom = `${files[rookFileIdx]}${colorToMate === 'w' ? '2' : '7'}` as Square;
      const mateTo = `${files[rookFileIdx]}${edgeRank}` as Square;

      c.put({type: 'k', color: enemyColor}, enemyK);
      c.put({type: 'k', color: colorToMate}, friendlyK);
      c.put({type: targetPiece, color: colorToMate}, mateFrom);

      const parts = c.fen().split(' ');
      parts[1] = colorToMate;
      const test = new Chess(parts.join(' '));
      try {
        const mv = test.move({from: mateFrom, to: mateTo});
        if (mv && test.isCheckmate()) {
          return {
            id: `proc-${targetPiece}-${Date.now()}-${attempt}`,
            patternId: `procedural-${targetPiece}`,
            name: `Random Edge ${PIECE_MATE_GUIDES[targetPiece].name} Mate`,
            piece: targetPiece,
            category: 'Procedural Generator',
            fen: parts.join(' '),
            colorToMate,
            winningSan: mv.san,
            from: mateFrom,
            to: mateTo,
            explanation: `Your King holds direct Opposition on ${friendlyK}, letting your ${PIECE_MATE_GUIDES[targetPiece].name} seal the ${edgeRank}th rank!`,
            perspectiveLabel: `${colorToMate === 'w' ? 'White' : 'Black'} to Mate (Random Board)`,
          };
        }
      } catch {
        // retry
      }
    }
  }

  return getRandomCheckmateChallenge(targetPiece, colorToMate, false);
}
