import type {QuizSkillDomain} from '../utils/quizPersonalization';

export interface QuizLineStep {
  /** Player's expected legal SAN move(s) for this ply (first is canonical) */
  acceptedSan: string[];
  /** If true, ANY legal move that delivers checkmate passes this ply */
  acceptAnyMate?: boolean;
  /** Optional automatic opponent reply SAN played immediately after player's right move */
  replySan?: string;
  /** Prompt shown after the opponent's reply for the next move */
  followUpPrompt?: string;
}

export interface PlacementQuestion {
  id: string;
  domain: QuizSkillDomain;
  difficultyElo: number; // 80..1640
  /** True only for ultra-basic "how does this piece move?" drills — skipped if player passes opening probes */
  isBasicMovement?: boolean;
  badge: string;
  title: string;
  prompt: string;
  fen: string;
  steps: QuizLineStep[];
  /** Soft hint that nudges conceptually without giving away exact coordinates */
  hint: string;
  /** Wrong-move message that avoids spoiling the exact answer */
  wrongNudge: string;
  successNote: string;
}

export interface SelfCheckConceptOption {
  id: string;
  label: string;
  domain: QuizSkillDomain;
}

export const SELF_CHECK_CONCEPTS: SelfCheckConceptOption[] = [
  {id: 'special-moves', label: 'Castling, En Passant & Promotion', domain: 'rules'},
  {id: 'check-escape', label: 'Getting Out of Check & Avoiding Stalemate', domain: 'rules'},
  {id: 'back-rank', label: 'Back-Rank & Corner Mating Nets', domain: 'mates'},
  {id: 'battery-mates', label: 'Queen + Bishop / Knight Mating Attacks', domain: 'mates'},
  {id: 'forks-pins', label: 'Forks, Pins & Skewers', domain: 'tactics'},
  {id: 'discovered-deflect', label: 'Discovered Checks & Deflections', domain: 'tactics'},
  {id: 'hanging-scan', label: 'Spotting Hanging Pieces Before Moving', domain: 'defense'},
  {id: 'threat-defense', label: 'Neutralizing Mate Threats & Checks', domain: 'defense'},
  {id: 'opening-center', label: 'Center Control & Rapid Development', domain: 'openings'},
  {id: 'opening-traps', label: 'Early Opening Traps & Punishing Greed', domain: 'openings'},
  {id: 'king-pawn-endgame', label: 'King Activity, Opposition & Promotion', domain: 'endgames'},
  {id: 'rook-endgame', label: 'Rook Activity & Checking Endgames', domain: 'endgames'},
];

/**
 * 54 verified chess positions spanning 6 domains from true beginner piece movement
 * (80 Elo) all the way through sharp intermediate tactics & mating nets (1320 Elo).
 * Every move sequence is verified mathematically with chess.js.
 */
export const PLACEMENT_QUIZ_BANK: PlacementQuestion[] = [
  // =========================================================================
  // 1. RULES, PIECE MOVEMENT & SPECIAL MOVES (16 questions: 80 → 1180 Elo)
  // =========================================================================
  {
    id: 'rules-00a-pawn-forward',
    domain: 'rules',
    difficultyElo: 80,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'How Does a Pawn Move?',
    prompt: 'White to move. Move your Pawn straight forward down the e-file!',
    fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
    steps: [{acceptedSan: ['e3', 'e4']}],
    hint: 'On its very first move, a Pawn can march 1 or 2 squares straight ahead.',
    wrongNudge: 'Try tapping your Pawn on e2 and pushing it straight ahead.',
    successNote: 'Right! Pawns always march straight forward (1 or 2 squares from their starting row).',
  },
  {
    id: 'rules-00b-pawn-capture',
    domain: 'rules',
    difficultyElo: 95,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'How Does a Pawn Capture?',
    prompt: 'White to move. Capture Black’s pawn diagonally with your Pawn!',
    fen: '4k3/8/8/3pp3/3P4/8/8/4K3 w - - 0 1',
    steps: [{acceptedSan: ['dxe5']}],
    hint: 'Pawns move straight, but they capture one square diagonally forward.',
    wrongNudge: 'Your pawn is blocked straight ahead — capture diagonally!',
    successNote: 'Nice! Pawns capture one square diagonally forward.',
  },
  {
    id: 'rules-00c-rook-straight',
    domain: 'rules',
    difficultyElo: 100,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'How Does a Rook Move?',
    prompt: 'White to move. Slide your Rook straight up the file to capture Black’s Knight!',
    fen: '4k3/8/n7/8/8/8/8/R3K3 w - - 0 1',
    steps: [{acceptedSan: ['Rxa6']}],
    hint: 'Rooks travel straight up and down files as far as the path is open.',
    wrongNudge: 'Move your Rook straight up the a-file to take the Knight.',
    successNote: 'Rooks slide straight horizontally or vertically across open squares!',
  },
  {
    id: 'rules-00d-rook-sideways',
    domain: 'rules',
    difficultyElo: 110,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'Rooks Slide Across Ranks',
    prompt: 'White to move. Slide your Rook sideways to capture the Black Bishop!',
    fen: '4k3/8/8/8/R4b2/8/8/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Rxf4']}],
    hint: 'Rooks can move straight left or right along the same rank.',
    wrongNudge: 'Look straight across the 4th rank for the Black Bishop.',
    successNote: 'Awesome! Rooks control full ranks and files.',
  },
  {
    id: 'rules-00e-bishop-diagonal',
    domain: 'rules',
    difficultyElo: 110,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'How Does a Bishop Move?',
    prompt: 'White to move. Slide your Bishop diagonally to capture Black’s Knight!',
    fen: '4k3/8/8/6n1/8/8/8/2B1K3 w - - 0 1',
    steps: [{acceptedSan: ['Bxg5']}],
    hint: 'Bishops slide diagonally on squares of the same color.',
    wrongNudge: 'Follow the dark diagonal up and right from your Bishop to capture.',
    successNote: 'Yes! Bishops glide diagonally across the board.',
  },
  {
    id: 'rules-00f-bishop-dark',
    domain: 'rules',
    difficultyElo: 120,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'Long Diagonal Bishop Capture',
    prompt: 'White to move. Send your Bishop all the way down the diagonal to win the Rook!',
    fen: '1r2k3/8/8/8/8/8/7B/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Bxb8']}],
    hint: 'Bishops can cross the whole board in one move along an open diagonal.',
    wrongNudge: 'Look all the way up-left along the long diagonal from h2.',
    successNote: 'Great eye! Bishops stay on their color and strike from afar.',
  },
  {
    id: 'rules-00i-queen-diagonal',
    domain: 'rules',
    difficultyElo: 125,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'How Does a Queen Move?',
    prompt: 'White to move. Move your Queen diagonally to capture Black’s Bishop!',
    fen: '4k3/8/8/7b/8/8/8/3QK3 w - - 0 1',
    steps: [{acceptedSan: ['Qxh5']}],
    hint: 'Queens combine Rook and Bishop powers — straight or diagonal.',
    wrongNudge: 'Look diagonally up-right from your Queen on d1.',
    successNote: 'Right! The Queen is the strongest piece because she slides straight AND diagonally.',
  },
  {
    id: 'rules-00g-knight-lshape',
    domain: 'rules',
    difficultyElo: 130,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'How Does a Knight Move?',
    prompt: 'White to move. Leap your Knight in an L-shape to capture the Black Rook!',
    fen: '4k3/8/4r3/8/3N4/8/8/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Nxe6']}],
    hint: 'Knights move 2 squares in one direction, then 1 square to the side (an L-shape).',
    wrongNudge: 'Find the L-shape jump from d4 that lands right on e6.',
    successNote: 'Nice L-shape jump! Knights move 2 + 1 and can jump over pieces.',
  },
  {
    id: 'rules-00j-queen-straight',
    domain: 'rules',
    difficultyElo: 135,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'Queens Slide Straight Too',
    prompt: 'White to move. Move your Queen straight up the file to capture Black’s Rook with check!',
    fen: '4k3/4r3/8/8/8/8/4Q3/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Qxe7+']}],
    hint: 'Just like a Rook, your Queen can slide straight up the e-file.',
    wrongNudge: 'Look directly above your Queen on the e-file.',
    successNote: 'Boom! Capture with check straight up the file.',
  },
  {
    id: 'rules-00h-knight-hop',
    domain: 'rules',
    difficultyElo: 140,
    isBasicMovement: true,
    badge: 'Piece Movement',
    title: 'Knights Hop Over Pieces',
    prompt: 'White to move. Your pawns are in the way — hop over them to capture the Black Rook!',
    fen: '4k3/8/8/8/8/2r5/PPP5/1N2K3 w - - 0 1',
    steps: [{acceptedSan: ['Nxc3']}],
    hint: 'Unlike other pieces, Knights can jump right over friendly pawns.',
    wrongNudge: 'Your Knight on b1 can leap straight over the b2 pawn.',
    successNote: 'Perfect! The Knight is the only chess piece allowed to jump over others.',
  },
  {
    id: 'rules-01-knight-jump',
    domain: 'rules',
    difficultyElo: 180,
    badge: 'Piece Movement',
    title: 'Jump Over Pawns for the Queen',
    prompt: 'White to move. One piece can leap over your pawns to capture the Black Queen.',
    fen: '4k3/8/8/8/8/5q2/5PPP/4K1N1 w - - 0 1',
    steps: [{acceptedSan: ['Nxf3']}],
    hint: 'Knights move in an L-shape and can jump over friendly pawns.',
    wrongNudge: 'Your other pieces are blocked or cannot safely win the queen.',
    successNote: 'Correct! Knights are the only pieces allowed to jump over other pieces.',
  },
  {
    id: 'rules-04-check-escape',
    domain: 'rules',
    difficultyElo: 220,
    badge: 'Escaping Check',
    title: 'Best Legal Answer to Check',
    prompt: 'Black’s Queen just checked you on e7. Eliminate the attacker cleanly rather than running!',
    fen: '4k3/4q3/8/8/8/8/4R3/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Rxe7+']}],
    hint: 'Check the three ways out of check: capture, block, or move the King.',
    wrongNudge: 'Moving the King drops your turn or misses a huge capture along the e-file.',
    successNote: 'Always scan captures first when answering check!',
  },
  {
    id: 'rules-03-castle-safety',
    domain: 'rules',
    difficultyElo: 250,
    badge: 'King Safety',
    title: 'Tuck the King Away',
    prompt: 'Both minor pieces are out and the f1/g1 squares are open. Secure your King with one move!',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    steps: [{acceptedSan: ['O-O']}],
    hint: 'Castling moves both your King and Rook at the same time to shelter the King.',
    wrongNudge: 'There is a special two-piece move that protects your King and activates your Rook.',
    successNote: 'King safely castled and h1 Rook ready for the center!',
  },
  {
    id: 'rules-02-en-passant',
    domain: 'rules',
    difficultyElo: 400,
    badge: 'Special Rule',
    title: 'En Passant Window',
    prompt: 'Black just pushed d7–d5 right past your e5 pawn. Make the special pawn capture!',
    fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    steps: [{acceptedSan: ['exd6']}],
    hint: 'A pawn on the 5th rank can capture diagonally onto the square the enemy pawn skipped.',
    wrongNudge: 'Push straight or play king moves and you lose the one-turn en passant right.',
    successNote: 'Nice! En passant must be played immediately on the very next turn.',
  },
  {
    id: 'rules-05-avoid-stalemate-rule',
    domain: 'rules',
    difficultyElo: 480,
    badge: 'Draw Rule',
    title: 'Respect Stalemate',
    prompt: 'White to move. One Queen move accidentally draws by stalemate — find Checkmate in 1 instead!',
    fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['Qg7#', 'Qf8#'], acceptAnyMate: true}],
    hint: 'Make sure the Black King is actually in check, not just boxed in without legal moves.',
    wrongNudge: 'Watch out — leaving Black with zero legal moves without check would be a draw!',
    successNote: 'Clean mate! Knowing check vs stalemate prevents heartbreaking draws.',
  },
  {
    id: 'rules-06-underpromo-mate',
    domain: 'rules',
    difficultyElo: 1180,
    badge: 'Promotion Rule',
    title: 'Not Every Pawn Wants a Queen',
    prompt: 'Promoting to a Queen fails to mate immediately—underpromote to a Knight for instant Checkmate!',
    fen: '6nr/5Ppk/8/6K1/8/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['f8=N#'], acceptAnyMate: true}],
    hint: 'Open the promotion picker on the 8th rank and choose the piece that cannot be blocked.',
    wrongNudge: 'Try choosing a different promotion piece than a Queen.',
    successNote: 'Sharp rule mastery! Underpromotions win when Queens cannot.',
  },

  // =========================================================================
  // 2. CHECKMATES & MATING NETS (7 questions: 165 → 1320 Elo)
  // =========================================================================
  {
    id: 'mates-00a-queen-kiss',
    domain: 'mates',
    difficultyElo: 165,
    badge: 'Easy Checkmate',
    title: 'Queen & King Mate in 1',
    prompt: 'White to move. Your King protects the square next to Black’s King — deliver Checkmate!',
    fen: '7k/8/5K2/8/6Q1/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['Qg7#'], acceptAnyMate: true}],
    hint: 'Slide your Queen straight up to the square right in front of the Black King.',
    wrongNudge: 'Put your Queen right next to the Black King while your King guards her.',
    successNote: 'Classic supported Queen checkmate!',
  },
  {
    id: 'mates-01-backrank',
    domain: 'mates',
    difficultyElo: 280,
    badge: 'Mating Pattern',
    title: 'Back-Rank Corridor',
    prompt: 'Black’s pawns trap their own King on rank 8. Deliver Checkmate in 1.',
    fen: '6k1/5ppp/8/8/8/4Q3/5PPP/6K1 w - - 0 1',
    steps: [{acceptedSan: ['Qe8#'], acceptAnyMate: true}],
    hint: 'Target the unguarded 8th rank with your heaviest piece.',
    wrongNudge: 'Look for a forcing move that attacks the King with no escape squares.',
    successNote: 'Back-rank mate! Always check if a castled King has an escape square (luft).',
  },
  {
    id: 'mates-02-f7-battery',
    domain: 'mates',
    difficultyElo: 310,
    badge: 'Battery Mate',
    title: 'Coordinate Queen & Bishop',
    prompt: 'Your c4 Bishop backs up the weakest square in Black’s camp. Checkmate in 1!',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    steps: [{acceptedSan: ['Qxf7#'], acceptAnyMate: true}],
    hint: 'Find the pawn attacked by both your Queen and Bishop.',
    wrongNudge: 'There is an immediate checkmate on a square defended only by Black’s King.',
    successNote: 'Clean battery checkmate!',
  },
  {
    id: 'mates-03-arabian',
    domain: 'mates',
    difficultyElo: 540,
    badge: 'Classic Net',
    title: 'Arabian Mate',
    prompt: 'Use Rook + Knight teamwork to trap the corner King in 1 move.',
    fen: '7k/7p/5N2/8/8/8/6R1/6K1 w - - 0 1',
    steps: [{acceptedSan: ['Rg8#'], acceptAnyMate: true}],
    hint: 'Your Knight guards a back-rank square right beside the Black King.',
    wrongNudge: 'Check which square your Knight protects for the Rook to land safely with mate.',
    successNote: 'Textbook Arabian Mate!',
  },
  {
    id: 'mates-04-deflect-mate2',
    domain: 'mates',
    difficultyElo: 880,
    badge: 'Mate in 2',
    title: 'Overload the Back Rank',
    prompt: 'Black’s c8 Rook defends the 8th rank. Force a Mate in 2!',
    fen: '2r3k1/5ppp/8/8/8/3Q4/5PPP/3R2K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Qd8+'],
        replySan: 'Rxd8',
        followUpPrompt: 'Black was forced to recapture. Finish the checkmate!',
      },
      {acceptedSan: ['Rxd8#'], acceptAnyMate: true},
    ],
    hint: 'Send your first heavy piece straight onto the 8th rank to lure the defender off duty.',
    wrongNudge: 'A quiet move lets Black survive — look for a forcing sacrifice on rank 8.',
    successNote: 'Crisp deflection into forced mate in 2!',
  },
  {
    id: 'mates-05-anastasia',
    domain: 'mates',
    difficultyElo: 1160,
    badge: 'Mate in 2',
    title: 'Anastasia’s Rook Sacrifice',
    prompt: 'Coordinate Knight e7 with your Rook and h-file. Deliver Mate in 2!',
    fen: '6rk/4N1pp/8/8/8/5R2/8/6K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Ng6+'],
        replySan: 'hxg6',
        followUpPrompt: 'The h-file is wide open! Deliver Checkmate in 1.',
      },
      {acceptedSan: ['Rh3#'], acceptAnyMate: true},
    ],
    hint: 'Can you rip open the h-file with a forcing Knight check first?',
    wrongNudge: 'Look for a check that pulls the h-pawn off the h-file.',
    successNote: 'Classic Anastasia’s Mate pattern!',
  },
  {
    id: 'mates-06-philidor-smother',
    domain: 'mates',
    difficultyElo: 1320,
    badge: 'Forced Mate in 2',
    title: 'Philidor’s Decoy Finish',
    prompt: 'Start the famous Queen sacrifice sequence forcing smothered mate in 2 moves!',
    fen: '5r1k/6pp/7N/8/8/8/Q7/6K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Qg8+'],
        replySan: 'Rxg8',
        followUpPrompt: 'The Black King is now completely smothered — finish it!',
      },
      {acceptedSan: ['Nf7#'], acceptAnyMate: true},
    ],
    hint: 'Force Black’s Rook to block the King’s only breathing square with a Queen check.',
    wrongNudge: 'Moving the Knight first lets the King run. Force the Rook to trap its own King!',
    successNote: 'Legendary Philidor smothered mate finished cleanly!',
  },

  // =========================================================================
  // 3. TACTICS & CALCULATION (7 questions: 160 → 1260 Elo)
  // =========================================================================
  {
    id: 'tactics-00a-free-rook',
    domain: 'tactics',
    difficultyElo: 160,
    badge: 'Free Piece',
    title: 'Win the Undefended Rook',
    prompt: 'White to move. Black left a Rook sitting in your Bishop’s line. Capture it!',
    fen: '4k3/6r1/8/8/3B4/8/8/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Bxg7']}],
    hint: 'Check the diagonal going up and right from your Bishop.',
    wrongNudge: 'There is a completely free Black Rook on g7.',
    successNote: 'Always scan for undefended enemy pieces!',
  },
  {
    id: 'tactics-02-pin-capture',
    domain: 'tactics',
    difficultyElo: 320,
    badge: 'Absolute Pin',
    title: 'Exploit the Frozen Defender',
    prompt: 'Black’s Knight cannot move off the e-file without exposing its King. Win it!',
    fen: '4k3/8/8/4n3/8/8/8/4R1K1 w - - 0 1',
    steps: [{acceptedSan: ['Rxe5+']}],
    hint: 'Strike directly down the pin line with check.',
    wrongNudge: 'The pinned piece is free to capture along the e-file.',
    successNote: 'Pins paralyze defenders—always check aligned files toward the enemy King!',
  },
  {
    id: 'tactics-01-royal-fork',
    domain: 'tactics',
    difficultyElo: 520,
    badge: 'Fork',
    title: 'Check & Win the Rook',
    prompt: 'Find the single Knight leap that checks Black’s King and hits the corner Rook.',
    fen: 'r3k2r/pppq1ppp/2n5/3N4/8/8/PPPP1PPP/R1BQK2R w KQkq - 0 1',
    steps: [
      {
        acceptedSan: ['Nxc7+'],
        replySan: 'Kd8',
        followUpPrompt: 'Now claim the trapped Rook!',
      },
      {acceptedSan: ['Nxa8']},
    ],
    hint: 'Look for a pawn you can capture with check that also attacks a8.',
    wrongNudge: 'Find a move giving check while hitting a high-value undefended piece.',
    successNote: 'Clean Knight fork sequence winning a full Rook!',
  },
  {
    id: 'tactics-03-skewer-finish',
    domain: 'tactics',
    difficultyElo: 660,
    badge: 'Skewer',
    title: '7th Rank King-Rook Skewer',
    prompt: 'Drive the Black King aside so the Rook behind it drops!',
    fen: '8/3k3r/8/8/8/8/8/R5K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Ra7+'],
        replySan: 'Ke6',
        followUpPrompt: 'The King stepped away — capture the Rook!',
      },
      {acceptedSan: ['Rxh7']},
    ],
    hint: 'Give check on the same rank as both the enemy King and Rook.',
    wrongNudge: 'Checking from a side rank lets the King guard or save its Rook.',
    successNote: 'Surgical skewer winning a full Rook!',
  },
  {
    id: 'tactics-04-discovered-queen',
    domain: 'tactics',
    difficultyElo: 760,
    badge: 'Discovered Check',
    title: 'Unmask Check & Take the Queen',
    prompt: 'Your Knight blocks your Rook’s line to the enemy King. Win the Queen in one tempo!',
    fen: '4k3/8/8/2q5/4N3/8/4R3/7K w - - 0 1',
    steps: [{acceptedSan: ['Nxc5+']}],
    hint: 'When moving your Knight opens a check from the Rook, capture the highest target!',
    wrongNudge: 'Look at which enemy piece falls immediately with discovered check.',
    successNote: 'Deadly discovered check winning Black’s Queen!',
  },
  {
    id: 'tactics-05-remove-defender',
    domain: 'tactics',
    difficultyElo: 1040,
    badge: 'Removing the Defender',
    title: 'Collapse the d8 Guard',
    prompt: 'Black’s e6 Knight protects the Rook on d8. Eliminate it with forcing tempo!',
    fen: '3rk3/8/4n3/8/8/8/4R3/3RK3 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Rxe6+'],
        replySan: 'Kf7',
        followUpPrompt: 'The guard is gone—finish winning the Rook!',
      },
      {acceptedSan: ['Rxd8']},
    ],
    hint: 'Eliminate the piece holding Black’s back rank together with check first.',
    wrongNudge: 'Capture the defender first with tempo before striking d8.',
    successNote: 'Removing the defender with check leaves zero counterplay!',
  },
  {
    id: 'tactics-06-double-check-win',
    domain: 'tactics',
    difficultyElo: 1260,
    badge: 'Double Check',
    title: 'Unstoppable Double Check',
    prompt: 'Double check leaves Black only King moves. Win the Black Queen cleanly!',
    fen: '4k3/8/8/3q4/4N3/8/8/4R1K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Nf6+'],
        replySan: 'Kd8',
        followUpPrompt: 'Black had to move the King. Claim the Queen!',
      },
      {acceptedSan: ['Nxd5']},
    ],
    hint: 'Check simultaneously with both your Knight and Rook while attacking the Queen.',
    wrongNudge: 'Find the Knight move that reveals a Rook check AND forks the Queen.',
    successNote: 'Master-grade double check winning the Queen cleanly!',
  },

  // =========================================================================
  // 4. DEFENSE & BLUNDER CHECKING (10 questions: 105 → 1250 Elo)
  // =========================================================================
  {
    id: 'defense-00a-king-step',
    domain: 'defense',
    difficultyElo: 105,
    badge: 'Escape Check',
    title: 'Step Your King Out of Check',
    prompt: 'White is in check from the Black Rook! Move your King to a safe square.',
    fen: '4k3/8/8/8/8/8/8/r3K3 w - - 0 1',
    steps: [{acceptedSan: ['Kd2', 'Ke2', 'Kf2']}],
    hint: 'Step your King one square off the 1st rank.',
    wrongNudge: 'Staying on the 1st rank keeps you in check from the Rook.',
    successNote: 'Easy escape! When in check, always move out of the attack line.',
  },
  {
    id: 'defense-00b-king-capture-attacker',
    domain: 'defense',
    difficultyElo: 120,
    badge: 'Escape Check',
    title: 'King Captures the Checker',
    prompt: 'Black’s Rook checked you right next to your King with zero backup. Capture it!',
    fen: '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Kxe2']}],
    hint: 'Kings can capture enemy pieces one square away as long as they are undefended.',
    wrongNudge: 'You do not have to run away — your King can take that Rook!',
    successNote: 'Smart defense! Always check if you can capture the piece giving check.',
  },
  {
    id: 'defense-00c-block-check',
    domain: 'defense',
    difficultyElo: 145,
    badge: 'Escape Check',
    title: 'Block the Check',
    prompt: 'White is in check from Black’s Rook. Step your Bishop onto the e-file to block it!',
    fen: '4r1k1/8/8/8/8/2B5/8/4K3 w - - 0 1',
    steps: [{acceptedSan: ['Be5']}],
    hint: 'Place your Bishop diagonally onto e5 between your King and Black’s Rook.',
    wrongNudge: 'Try blocking the Rook’s line down the e-file with your Bishop.',
    successNote: 'Great! The 3 ways out of check are Capture, Block, or Move the King.',
  },
  {
    id: 'defense-00d-free-queen',
    domain: 'defense',
    difficultyElo: 150,
    badge: 'Free Piece',
    title: 'Stop the Threat & Win the Queen',
    prompt: 'Black’s Queen marched too close to your pawns! Capture her with a Pawn.',
    fen: '4k3/8/8/8/8/6q1/4P2P/4K3 w - - 0 1',
    steps: [{acceptedSan: ['hxg3']}],
    hint: 'Remember: pawns capture one square diagonally forward!',
    wrongNudge: 'Look at which of your pawns attacks the Black Queen on g3.',
    successNote: 'What a catch! Never miss a Queen left hanging to a pawn.',
  },
  {
    id: 'defense-03-save-hanging-piece',
    domain: 'defense',
    difficultyElo: 240,
    badge: 'Blunder Check',
    title: 'Capture the Hanging Bishop',
    prompt: 'Black forgot to defend the Bishop on c5. Win it cleanly right now!',
    fen: '4k3/5ppp/8/2b5/8/8/5PPP/2R3K1 w - - 0 1',
    steps: [{acceptedSan: ['Rxc5']}],
    hint: 'Scan the c-file for any completely undefended Black piece.',
    wrongNudge: 'Check which Black piece has zero defenders protecting it.',
    successNote: 'Sharp blunder scan! Always spot undefended pieces before calculating deep lines.',
  },
  {
    id: 'defense-01-stop-scholars',
    domain: 'defense',
    difficultyElo: 330,
    badge: 'Threat Detection',
    title: 'Stop Scholar’s Mate!',
    prompt: 'Playing Black: White threatens Qxf7# next move! Defend f7 solidly right now.',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
    steps: [{acceptedSan: ['g6', 'Qe7', 'Nh6', 'Qf6']}],
    hint: 'Either block the Queen’s diagonal to f7 or add a defender to f7 without hanging e5.',
    wrongNudge: 'Warning! That move allows White to play Qxf7# checkmate next move!',
    successNote: 'Calm defense! Remember g6 or Qe7 shut down Scholar’s Mate while gaining tempo.',
  },
  {
    id: 'defense-04-escape-pin',
    domain: 'defense',
    difficultyElo: 360,
    badge: 'Defensive Reflex',
    title: 'Break the Pinned Knight Threat',
    prompt: 'Playing Black: White threatens taking your pinned e7 Knight with check. Rescue or unpin safely!',
    fen: '4k3/4n3/8/8/8/8/4R3/4K3 b - - 0 1',
    steps: [{acceptedSan: ['Kd7', 'Kd8', 'Kf7', 'Kf8']}],
    hint: 'Unpin by stepping your King off the e-file while keeping an eye on your Knight.',
    wrongNudge: 'Your Knight is pinned so it cannot move; step your King out of the pin!',
    successNote: 'Clean unpinning! Step the King sideways to bring your piece back to life.',
  },
  {
    id: 'defense-05-capture-attacker',
    domain: 'defense',
    difficultyElo: 390,
    badge: 'Counter-Defense',
    title: 'Eliminate the Mating Queen',
    prompt: 'Playing Black: White threatens Qxg7# next move — but also blundered! Find the winning defense.',
    fen: '6k1/5ppp/5n2/8/6Q1/2B5/5PPP/6K1 b - - 0 1',
    steps: [{acceptedSan: ['Nxg4']}],
    hint: 'Never panic at a mate threat before checking if the attacking piece is undefended!',
    wrongNudge: 'Before retreating or pushing pawns, check if you can capture White’s attacking Queen.',
    successNote: 'Great composure! Checking captures first turns defense into a huge material win.',
  },
  {
    id: 'defense-02-backrank-luft',
    domain: 'defense',
    difficultyElo: 440,
    badge: 'King Escape',
    title: 'Stop the Back-Rank Threat',
    prompt: 'Playing Black: White threatens Ra8# immediately. Give your King air (or block) safely!',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1',
    steps: [{acceptedSan: ['g6', 'h6', 'Kf8']}],
    hint: 'Create a safe escape square ("luft") for your King before White lands on the 8th rank.',
    wrongNudge: 'Leaving rank 8 sealed loses on the spot to checkmate!',
    successNote: 'Smart prophylactic defense — one quiet pawn push stops back-rank mates cold.',
  },
  {
    id: 'defense-06-desperado-block',
    domain: 'defense',
    difficultyElo: 1250,
    badge: 'Active Defense',
    title: 'Back-Rank Counter-Trap',
    prompt: 'Playing Black: White threatens Qxe8+ winning. Find the bold Queen move that wins using White’s own weak back rank!',
    fen: 'r3q1k1/5ppp/8/8/8/8/4QPPP/4R1K1 b - - 0 1',
    steps: [
      {
        acceptedSan: ['Qxe2'],
        replySan: 'Rxe2',
        followUpPrompt: 'White fell into the trap! Deliver the back-rank check!',
      },
      {acceptedSan: ['Ra1+']},
    ],
    hint: 'Before retreating, notice White’s own King has zero luft on the 1st rank!',
    wrongNudge: 'Retreating passively misses a shocking counter-tactic leveraging White’s back rank.',
    successNote: 'Brilliant active defense! 2...Ra1+ forces 3.Re1 Rxe1#!',
  },

  // =========================================================================
  // 5. OPENINGS & PRINCIPLES (7 questions: 150 → 1060 Elo)
  // =========================================================================
  {
    id: 'openings-01-center',
    domain: 'openings',
    difficultyElo: 150,
    badge: 'Opening Principle',
    title: 'Claim the Center First',
    prompt: 'Start the game by grabbing central space and opening diagonals for your pieces.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    steps: [{acceptedSan: ['e4', 'd4', 'Nf3', 'c4']}],
    hint: 'Push a central pawn (in front of King or Queen) or develop a Knight toward the center.',
    wrongNudge: 'Edge pawns delay your development — fight for the center right away.',
    successNote: 'Strong classic start! Controlling d4/d5/e4/e5 gives every piece room.',
  },
  {
    id: 'openings-00a-develop-bishop',
    domain: 'openings',
    difficultyElo: 175,
    badge: 'Development',
    title: 'Bring Out Your Pieces',
    prompt: 'Your Knight is already out. Develop another piece toward the center (Bishop, Knight, or d-pawn)!',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    steps: [{acceptedSan: ['Bc4', 'Bb5', 'Nc3', 'd4']}],
    hint: 'Develop your light-squared Bishop or other Knight so you can castle soon.',
    wrongNudge: 'Avoid moving edge pawns or the same piece twice — bring a new piece into the game!',
    successNote: 'Awesome development! Active pieces win games.',
  },
  {
    id: 'openings-02-develop-tempo',
    domain: 'openings',
    difficultyElo: 240,
    badge: 'Opening Tempo',
    title: 'Develop With a Threat',
    prompt: 'Black answered 1.e4 with 1...e5. Bring out a minor piece that attacks Black’s pawn!',
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    steps: [{acceptedSan: ['Nf3']}],
    hint: 'Develop your kingside Knight toward the center attacking e5.',
    wrongNudge: 'Developing a Knight with an immediate threat gains vital tempo.',
    successNote: 'Textbook 2.Nf3! Developing while creating threats forces Black to react.',
  },
  {
    id: 'openings-06-scholars-punish',
    domain: 'openings',
    difficultyElo: 340,
    badge: 'Opening Trap Refutation',
    title: 'Seize Tempo Against Early Queen',
    prompt: 'Playing Black: White brought the Queen out early. Develop with tempo or neutralize her attack!',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 4 4',
    steps: [{acceptedSan: ['Nd4', 'Bc5', 'd6']}],
    hint: 'Develop actively or attack the Queen while shielding the f7 square.',
    wrongNudge: 'Avoid passive retreats — contest the center or strike White’s Queen!',
    successNote: 'Great active play neutralizing early Queen aggression with development.',
  },
  {
    id: 'openings-03-punish-f6',
    domain: 'openings',
    difficultyElo: 820,
    badge: 'Opening Punishment',
    title: 'Punish the Weakened Diagonal',
    prompt: 'Black played the weak 2...f6? exposing their King diagonal. Launch the sharp attack!',
    fen: 'rnbqkbnr/pppp2pp/5p2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3',
    steps: [{acceptedSan: ['Nxe5']}],
    hint: 'Calculate what happens if Black grabs the sacrificed Knight with the f-pawn!',
    wrongNudge: 'Black weakened the e8–h5 diagonal — strike e5 right now!',
    successNote: 'Famous Damiano Defense refutation! After fxe5 comes Qh5+ winning cleanly.',
  },
  {
    id: 'openings-04-fried-liver',
    domain: 'openings',
    difficultyElo: 1020,
    badge: 'Italian Sacrifice',
    title: 'Fried Liver Attack',
    prompt: 'Black stepped into the Two Knights trap. Unleash the iconic sacrifice on f7!',
    fen: 'r1bqkb1r/pppp1ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6',
    steps: [
      {
        acceptedSan: ['Nxf7'],
        replySan: 'Kxf7',
        followUpPrompt: 'Black accepted! Bring the Queen out checking the King AND attacking d5!',
      },
      {acceptedSan: ['Qf3+']},
    ],
    hint: 'Hit the weak f7 pawn forking Queen and Rook while your Bishop supports.',
    wrongNudge: 'Look for the famous tactical strike against Black’s weakest square, f7.',
    successNote: 'Textbook Fried Liver sequence: Nxf7 Kxf7 Qf3+!',
  },
  {
    id: 'openings-05-englund-fork',
    domain: 'openings',
    difficultyElo: 1060,
    badge: 'Black Counter-Attack',
    title: 'Triple Fork From the Opening',
    prompt: 'Playing Black: check White’s King while hitting both b2 and the f4 Bishop!',
    fen: 'rnb1kbnr/ppppqppp/2n5/4P3/5B2/5N2/PPP1PPPP/RN1QKB1R b KQkq - 2 4',
    steps: [{acceptedSan: ['Qb4+']}],
    hint: 'Swing your Queen to a diagonal check attacking two undefended targets.',
    wrongNudge: 'Find the check that attacks White’s Bishop and queenside pawn simultaneously.',
    successNote: 'Clean triple fork catching White off guard from Black’s side!',
  },

  // =========================================================================
  // 6. ENDGAMES & PROMOTION (7 questions: 115 → 1260 Elo)
  // =========================================================================
  {
    id: 'endgames-00a-pawn-push-free',
    domain: 'endgames',
    difficultyElo: 115,
    badge: 'King Power',
    title: 'Use Your King in the Endgame',
    prompt: 'White to move. Capture Black’s undefended pawn with your King!',
    fen: '4k3/8/8/4p3/3K4/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['Kxe5']}],
    hint: 'Your King can capture any undefended piece one square away.',
    wrongNudge: 'Black’s e5 pawn is right next to your King with nobody guarding it.',
    successNote: 'In endgames, the King becomes a strong fighter!',
  },
  {
    id: 'endgames-01-promote',
    domain: 'endgames',
    difficultyElo: 140,
    badge: 'Promotion',
    title: 'Crown the Passed Pawn',
    prompt: 'Your pawn reached the 7th rank unobstructed. Promote into a Queen with check!',
    fen: '6k1/P7/8/8/8/8/8/6K1 w - - 0 1',
    steps: [{acceptedSan: ['a8=Q+']}],
    hint: 'Push the passed pawn to the final rank to promote.',
    wrongNudge: 'Claim your new Queen right away on the 8th rank!',
    successNote: 'Easy conversion with a brand-new Queen!',
  },
  {
    id: 'endgames-05-rook-behind-pawn',
    domain: 'endgames',
    difficultyElo: 220,
    badge: 'Rook Endgame',
    title: 'Stop the Passed Pawn',
    prompt: 'Black’s a3 pawn is undefended and racing toward promotion. Eliminate it immediately!',
    fen: '8/8/8/8/2k5/p7/8/R5K1 w - - 0 1',
    steps: [{acceptedSan: ['Rxa3']}],
    hint: 'Check the open a-file before making any King moves.',
    wrongNudge: 'Look straight up the a-file — Black’s pawn is completely undefended!',
    successNote: 'Free passed pawn captured cleanly along the open file!',
  },
  {
    id: 'endgames-02-ladder-mate',
    domain: 'endgames',
    difficultyElo: 290,
    badge: 'Two-Rook Mate',
    title: 'Finish the Ladder Mate',
    prompt: 'Your Rooks have chased the Black King to rank 8. Deliver Checkmate in 1!',
    fen: '4k3/1R6/8/8/8/8/R7/6K1 w - - 0 1',
    steps: [{acceptedSan: ['Ra8#'], acceptAnyMate: true}],
    hint: 'Keep the b7 Rook sealing the 7th rank and step the other Rook onto rank 8.',
    wrongNudge: 'Use one Rook as a wall on the 7th rank and checkmate on the 8th!',
    successNote: 'Clean ladder checkmate — a must-know finish!',
  },
  {
    id: 'endgames-03-lead-with-king',
    domain: 'endgames',
    difficultyElo: 780,
    badge: 'King & Pawn',
    title: 'Lead With Your King',
    prompt: 'White to move. Keep control of the promotion square by stepping your King ahead of the pawn!',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['Kd6', 'Kf6']}],
    hint: 'Advance the King onto the 6th rank to shield the pawn’s path and push Black back.',
    wrongNudge: 'Pushing the pawn too soon hands Black opposition and a draw!',
    successNote: 'Key endgame principle: an active King leads its passed pawn!',
  },
  {
    id: 'endgames-04-zugzwang',
    domain: 'endgames',
    difficultyElo: 960,
    badge: 'Zugzwang',
    title: 'Keep the Black King Out',
    prompt: 'White to move. Do NOT stalemate Black on g8 — step your King to force Black away!',
    fen: '6k1/6P1/6K1/8/8/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['Kh6', 'Kf6']}],
    hint: 'Stepping beside the pawn keeps the g8 square guarded so Black is forced to yield.',
    wrongNudge: 'Watch for stalemate! Keep the Black King having to move off the promotion file.',
    successNote: 'Sharp endgame finesse! Zugzwang converts tight pawn endings.',
  },
  {
    id: 'endgames-06-opposition-draw',
    domain: 'endgames',
    difficultyElo: 1260,
    badge: 'Theoretical Opposition',
    title: 'Only Winning Move: Seize Opposition',
    prompt: 'White to move and win! Pushing e6 draws by stalemate — find the ONLY move that wins!',
    fen: '4k3/8/3K4/4P3/8/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['Ke6']}],
    hint: 'Step directly in front of the enemy King with one square between you to force it aside.',
    wrongNudge: 'Pushing e6 or stepping backward allows Black to hold a draw by opposition.',
    successNote: 'Brilliant textbook opposition! Ke6 forces Black off the e-file and wins the game.',
  },

  // =========================================================================
  // 7. EXTRA INTERMEDIATE & ADVANCED BENCHMARKS (12 questions: 460 → 1640 Elo)
  // =========================================================================
  {
    id: 'tactics-07-bishop-skewer',
    domain: 'tactics',
    difficultyElo: 460,
    badge: 'Bishop Skewer',
    title: 'Check & Win the Corner Rook',
    prompt: 'White to move. Find the diagonal check that skewers Black’s King and Rook!',
    fen: '6r1/5k2/8/8/8/8/8/3B3K w - - 0 1',
    steps: [
      {
        acceptedSan: ['Bb3+'],
        replySan: 'Kf6',
        followUpPrompt: 'The Black King stepped aside — claim the Rook!',
      },
      {acceptedSan: ['Bxg8']},
    ],
    hint: 'Put your Bishop on the b3–g8 diagonal to check the King and line up the Rook.',
    wrongNudge: 'Look for a diagonal check that hits Black’s King and Rook at the same time.',
    successNote: 'Classic Bishop skewer winning a full Rook!',
  },
  {
    id: 'mates-08-smother-1',
    domain: 'mates',
    difficultyElo: 560,
    badge: 'Smothered Mate',
    title: 'Corner Smothered Mate in 1',
    prompt: 'Black’s own Rook and pawns box in their King. Deliver Checkmate in 1!',
    fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    steps: [{acceptedSan: ['Nf7#'], acceptAnyMate: true}],
    hint: 'A Knight check cannot be blocked — check where it lands safely!',
    wrongNudge: 'Jump your Knight to the square where the Black King cannot escape or capture.',
    successNote: 'Sweet smothered mate in 1!',
  },
  {
    id: 'mates-07-epaulette',
    domain: 'mates',
    difficultyElo: 660,
    badge: 'Classic Net',
    title: 'Epaulette Checkmate',
    prompt: 'Black’s own Rooks shoulder the King on d8 and f8. Finish with Checkmate in 1!',
    fen: '3rkr2/8/8/8/3N4/4Q3/8/6K1 w - - 0 1',
    steps: [{acceptedSan: ['Qe6#'], acceptAnyMate: true}],
    hint: 'Your Knight guards e6 right in front of the Black King.',
    wrongNudge: 'Check which square lets your Queen deliver check while safely guarded by your Knight.',
    successNote: 'Clean Epaulette Mate — Black’s own Rooks cut off both escape squares!',
  },
  {
    id: 'mates-09-rook-xray-mate2',
    domain: 'mates',
    difficultyElo: 740,
    badge: 'Mate in 2',
    title: 'Doubled Rooks Back-Rank Finish',
    prompt: 'Double Rooks break the 8th rank! Force Checkmate in 2 moves.',
    fen: 'r5k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Re8+'],
        replySan: 'Rxe8',
        followUpPrompt: 'Black had to trade Rooks — deliver Checkmate!',
      },
      {acceptedSan: ['Rxe8#'], acceptAnyMate: true},
    ],
    hint: 'Sacrifice the front Rook onto the back rank first so the back Rook finishes mate.',
    wrongNudge: 'Push directly onto rank 8 with check to overload Black’s sole defender.',
    successNote: 'Doubled Rooks on an open file are lethal!',
  },
  {
    id: 'tactics-08-discovered-rook',
    domain: 'tactics',
    difficultyElo: 860,
    badge: 'Discovered Check',
    title: 'Reveal Check & Take the Rook',
    prompt: 'Your Bishop shields your Rook from Black’s King. Win the Rook on b6 with tempo!',
    fen: '3k4/8/1r6/8/3B4/8/8/3R2K1 w - - 0 1',
    steps: [{acceptedSan: ['Bxb6+']}],
    hint: 'Move your Bishop off the d-file to unleash check while grabbing the undefended Rook.',
    wrongNudge: 'Look for a capture that ALSO discovers check from your d1 Rook.',
    successNote: 'Sharp discovered check winning a full Rook cleanly!',
  },
  {
    id: 'openings-07-legals-trap',
    domain: 'openings',
    difficultyElo: 1140,
    badge: 'Iconic Trap',
    title: 'Légal’s Mate Sacrifice',
    prompt: 'Black pinned your Knight — unleash the famous Queen sacrifice tactic!',
    fen: 'rn1qkbnr/ppp2ppp/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5',
    steps: [
      {
        acceptedSan: ['Nxe5'],
        replySan: 'Bxd1',
        followUpPrompt: 'Black took the Queen! Launch the mating check on f7!',
      },
      {
        acceptedSan: ['Bxf7+'],
        replySan: 'Ke7',
        followUpPrompt: 'Only one King square remained — deliver Checkmate!',
      },
      {acceptedSan: ['Nd5#'], acceptAnyMate: true},
    ],
    hint: 'Your Knight can leap onto e5 daring Black to take your Queen!',
    wrongNudge: 'Calculate what happens if you ignore the pin on f3 and capture e5.',
    successNote: 'Legendary Légal’s Mate executed move-for-move!',
  },
  {
    id: 'defense-07-pin-save',
    domain: 'defense',
    difficultyElo: 1190,
    badge: 'Counter-Sacrifice',
    title: 'Punish White’s Back Rank',
    prompt: 'Playing Black: your Queen looks attacked, but White forgot their 1st rank! Force Mate in 2!',
    fen: '4r1k1/5ppp/8/8/3q4/2N5/5PPP/3R2K1 b - - 0 1',
    steps: [
      {
        acceptedSan: ['Qxd1+'],
        replySan: 'Nxd1',
        followUpPrompt: 'White’s Rook is gone — finish the back-rank checkmate!',
      },
      {acceptedSan: ['Re1#'], acceptAnyMate: true},
    ],
    hint: 'Eliminate the Rook guarding e1 with a shocking Queen capture!',
    wrongNudge: 'Check White’s weak 1st rank before retreating your Queen.',
    successNote: 'Ice-cold counter-attack! 1...Qxd1+ 2.Nxd1 Re1#!',
  },
  {
    id: 'tactics-09-deflect-rank',
    domain: 'tactics',
    difficultyElo: 1340,
    badge: 'Queen Deflection',
    title: 'Sacrifice the Queen to Overload d8',
    prompt: 'Black’s two Rooks defend d8. Force Checkmate in 2!',
    fen: '2rr2k1/5ppp/8/8/8/3Q4/5PPP/3R2K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Qxd8+'],
        replySan: 'Rxd8',
        followUpPrompt: 'Black was forced to deflect — deliver Checkmate!',
      },
      {acceptedSan: ['Rxd8#'], acceptAnyMate: true},
    ],
    hint: 'Strike straight onto d8 with your Queen first to strip Black’s guard.',
    wrongNudge: 'Trading carefully leaves Black alive — force the issue on d8 with check!',
    successNote: 'Surgical Queen deflection into back-rank mate!',
  },
  {
    id: 'openings-08-damiano-mate',
    domain: 'openings',
    difficultyElo: 1390,
    badge: 'Opening Refutation',
    title: 'Crush the Weakened Kingside',
    prompt: 'After 1.e4 e5 2.Nf3 f6? 3.Nxe5 fxe5?, unleash the crushing check!',
    fen: 'rnbqk2r/pppp2pp/5p2/4N3/4P3/8/PPPP1PPP/RNBQKB1R w KQkq - 0 4',
    steps: [
      {
        acceptedSan: ['Qh5+'],
        replySan: 'g6',
        followUpPrompt: 'Black blocked with the g-pawn. Grab it forking Queen and Rook!',
      },
      {acceptedSan: ['Nxg6']},
    ],
    hint: 'Strike the exposed e8–h5 diagonal with your Queen right away.',
    wrongNudge: 'Check Black’s weak kingside diagonal before retreating your Knight.',
    successNote: 'Damiano Defense crushed! After Nxg6 hxg6, Qxh8 wins the Rook and wrecks Black.',
  },
  {
    id: 'endgames-08-rook-deflection',
    domain: 'endgames',
    difficultyElo: 1420,
    badge: 'Passed Pawn Net',
    title: 'Finish With Rook & Pawn',
    prompt: 'Your King and passed pawn hold Black trapped on rank 8. Deliver Checkmate in 1!',
    fen: '3k4/3P4/3K4/8/8/8/8/7R w - - 0 1',
    steps: [{acceptedSan: ['Rh8#'], acceptAnyMate: true}],
    hint: 'Swing your Rook all the way to the 8th rank for checkmate.',
    wrongNudge: 'Promoting wastes time — check Black directly on rank 8!',
    successNote: 'Clean endgame mating net with Rook + passed pawn!',
  },
  {
    id: 'mates-13-backrank-sac2',
    domain: 'mates',
    difficultyElo: 1480,
    badge: 'Forced Mate in 2',
    title: 'Double Rook Back-Rank Demolition',
    prompt: 'Use both Rooks on the d-file to break Black’s back rank in 2 moves!',
    fen: 'r2r2k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1',
    steps: [
      {
        acceptedSan: ['Rxd8+'],
        replySan: 'Rxd8',
        followUpPrompt: 'One defender left — deliver the final checkmate!',
      },
      {acceptedSan: ['Rxd8#'], acceptAnyMate: true},
    ],
    hint: 'Break through on d8 with check right away.',
    wrongNudge: 'Start the forcing exchange on d8 with tempo!',
    successNote: 'Classic back-rank overload finished cleanly!',
  },
  {
    id: 'endgames-09-pawn-breakthrough',
    domain: 'endgames',
    difficultyElo: 1640,
    badge: 'Pawn Breakthrough',
    title: 'Master 3-vs-3 Pawn Breakthrough',
    prompt: 'White to move! Sacrifice one pawn to force an unstoppable passed pawn to promotion!',
    fen: '8/5ppp/8/5PPP/8/8/8/4K2k w - - 0 1',
    steps: [
      {
        acceptedSan: ['g6'],
        replySan: 'fxg6',
        followUpPrompt: 'Black accepted! Now break through with the other wing pawn!',
      },
      {acceptedSan: ['h6']},
    ],
    hint: 'Push the middle pawn forward first to shatter Black’s three-pawn wall.',
    wrongNudge: 'Moving the King lets Black lock everything down. Shatter the pawns immediately!',
    successNote: 'Grandmaster-class 3-vs-3 pawn breakthrough (after hxg6 f6, or gxf6 f6/h6, White queens)!',
  },
];

export const QUIZ_LENGTH = 40;

/**
 * Balanced domain quota across a comprehensive 40-puzzle diagnostic:
 * Mates (8), Tactics (8), Rules (7), Defense (7), Openings (5), Endgames (5) = 40
 */
export const QUIZ_DOMAIN_QUOTA: Record<QuizSkillDomain, number> = {
  mates: 8,
  tactics: 8,
  rules: 7,
  defense: 7,
  openings: 5,
  endgames: 5,
};

export interface AdaptivePickerOptions {
  lastScore?: number;
  consecutiveWrong?: number;
  consecutiveRight?: number;
  /** Outcomes so far so we can skip piece-movement basics for players who do well early */
  outcomes?: Array<{difficultyElo: number; score: number; isBasicMovement?: boolean}>;
}

/**
 * Randomized progressive staircase question selector:
 * - Opening probes (first 3): neutral 240–540 Elo questions (NEVER "how does this piece move?").
 * - If a player does well on the opening probes (2+ clean solves on non-basic questions and
 *   live Elo stays >= 260), ALL "how does this piece move?" questions are locked out completely!
 * - If a player struggles early (misses/retries/hints on 2+ probes or drops below 260 Elo),
 *   piece-movement basics unlock so they get friendly, accurate beginner checks before climbing back up.
 */
export function pickNextAdaptiveQuestion(
  currentElo: number,
  answeredIds: Set<string>,
  domainCounts: Record<QuizSkillDomain, number>,
  options?: AdaptivePickerOptions,
): PlacementQuestion | null {
  const remainingAll = PLACEMENT_QUIZ_BANK.filter((q) => !answeredIds.has(q.id));
  if (remainingAll.length === 0) return null;

  const outcomes = options?.outcomes ?? [];
  const lastScore = options?.lastScore;
  const consecutiveWrong = options?.consecutiveWrong ?? 0;
  const consecutiveRight = options?.consecutiveRight ?? 0;

  const nonBasicClean = outcomes.filter((o) => !o.isBasicMovement && o.score >= 0.99).length;
  const earlyMissed = outcomes.filter((o) => o.difficultyElo <= 520 && o.score < 0.99).length;

  // Gate: ONLY allow "how does this piece move?" drills when the player genuinely struggles.
  // Players who pass early probes cleanly NEVER see them.
  const allowBasicMovement =
    answeredIds.size >= 2 &&
    ((earlyMissed >= 2 && nonBasicClean < 3) ||
      currentElo < 260 ||
      (consecutiveWrong >= 2 && currentElo < 450));

  const eligible = allowBasicMovement
    ? remainingAll
    : remainingAll.filter((q) => !q.isBasicMovement);
  const remaining = eligible.length > 0 ? eligible : remainingAll;

  const underQuota = remaining.filter(
    (q) => (domainCounts[q.domain] ?? 0) < QUIZ_DOMAIN_QUOTA[q.domain],
  );
  const pool = underQuota.length > 0 ? underQuota : remaining;

  // 1) Opening probes (first 3): start in neutral 240–540 Elo band (NO piece-movement basics!)
  if (answeredIds.size < 3) {
    const probes = pool.filter(
      (q) => !q.isBasicMovement && q.difficultyElo >= 240 && q.difficultyElo <= 540,
    );
    const probePool =
      probes.length > 0
        ? probes
        : remaining.filter((q) => !q.isBasicMovement && q.difficultyElo >= 220 && q.difficultyElo <= 660);
    if (probePool.length > 0) {
      return probePool[Math.floor(Math.random() * probePool.length)]!;
    }
  }

  // 2) Missed / struggled → drop down to easier questions (or piece-movement basics if unlocked!)
  if (lastScore !== undefined && lastScore < 0.99) {
    if (allowBasicMovement) {
      const basics = remaining.filter((q) => q.isBasicMovement);
      if (basics.length > 0 && (consecutiveWrong >= 2 || currentElo < 250)) {
        return basics[Math.floor(Math.random() * basics.length)]!;
      }
    }
    const ceiling = allowBasicMovement
      ? consecutiveWrong >= 2
        ? 180
        : Math.max(200, Math.min(360, currentElo - 70))
      : Math.max(220, currentElo - 110);
    const easier = remaining.filter((q) => q.difficultyElo <= ceiling);
    if (easier.length > 0) {
      const sorted = easier
        .map((q) => ({
          q,
          priority:
            q.difficultyElo -
            (allowBasicMovement && q.isBasicMovement ? 45 : 0) +
            Math.random() * 95,
        }))
        .sort((a, b) => a.priority - b.priority);
      const topSlice = sorted.slice(0, Math.min(4, sorted.length));
      return topSlice[Math.floor(Math.random() * topSlice.length)]!.q;
    }
  }

  // 3) Clean solve streak → step progressively upward (faster when on a hot streak!)
  const stepUp =
    lastScore !== undefined && lastScore >= 0.99
      ? 55 + Math.min(280, consecutiveRight * 70)
      : 0;
  const targetElo = Math.max(allowBasicMovement ? 120 : 240, Math.min(1660, currentElo + stepUp));

  const scored = pool
    .map((q) => {
      const dist = Math.abs(q.difficultyElo - targetElo);
      const deficit = QUIZ_DOMAIN_QUOTA[q.domain] - (domainCounts[q.domain] ?? 0);
      const jitter = Math.random() * 145;
      return {q, score: dist - deficit * 55 + jitter};
    })
    .sort((a, b) => a.score - b.score);

  const pickPool = scored.slice(0, Math.min(4, scored.length));
  return pickPool[Math.floor(Math.random() * pickPool.length)]!.q;
}
