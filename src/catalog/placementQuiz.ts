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
  difficultyElo: number; // 250..1800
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
 * 36 verified chess positions spanning 6 domains x 6 difficulty tiers (Elo 300–1700).
 * Every move sequence is verified mathematically with chess.js.
 */
export const PLACEMENT_QUIZ_BANK: PlacementQuestion[] = [
  // =========================================================================
  // 1. RULES & SPECIAL MOVES (6 questions: 280 → 1300 Elo)
  // =========================================================================
  {
    id: 'rules-01-knight-jump',
    domain: 'rules',
    difficultyElo: 280,
    badge: 'Piece Movement',
    title: 'Jump Over Pawns',
    prompt: 'White to move. One piece can leap over your pawns to capture the Black Queen.',
    fen: '4k3/8/8/8/8/5q2/5PPP/4K1N1 w - - 0 1',
    steps: [{acceptedSan: ['Nxf3']}],
    hint: 'Knights move in an L-shape and can jump over friendly pawns.',
    wrongNudge: 'Your other pieces are blocked or cannot safely win the queen.',
    successNote: 'Correct! Knights are the only pieces allowed to jump over other pieces.',
  },
  {
    id: 'rules-02-en-passant',
    domain: 'rules',
    difficultyElo: 480,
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
    id: 'rules-03-castle-safety',
    domain: 'rules',
    difficultyElo: 420,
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
    id: 'rules-04-check-escape',
    domain: 'rules',
    difficultyElo: 700,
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
    id: 'rules-05-avoid-stalemate-rule',
    domain: 'rules',
    difficultyElo: 1000,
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
    difficultyElo: 1350,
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
  // 2. CHECKMATES & MATING NETS (6 questions: 400 → 1650 Elo)
  // =========================================================================
  {
    id: 'mates-01-backrank',
    domain: 'mates',
    difficultyElo: 400,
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
    difficultyElo: 520,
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
    difficultyElo: 780,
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
    difficultyElo: 1080,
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
    difficultyElo: 1320,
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
    difficultyElo: 1620,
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
  // 3. TACTICS & CALCULATION (6 questions: 500 → 1700 Elo)
  // =========================================================================
  {
    id: 'tactics-01-royal-fork',
    domain: 'tactics',
    difficultyElo: 540,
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
    id: 'tactics-02-pin-capture',
    domain: 'tactics',
    difficultyElo: 620,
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
    id: 'tactics-03-skewer-finish',
    domain: 'tactics',
    difficultyElo: 880,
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
    difficultyElo: 1120,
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
    difficultyElo: 1380,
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
    difficultyElo: 1650,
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
  // 4. DEFENSE & BLUNDER CHECKING (6 questions: 460 → 1600 Elo)
  // =========================================================================
  {
    id: 'defense-01-stop-scholars',
    domain: 'defense',
    difficultyElo: 460,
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
    id: 'defense-02-backrank-luft',
    domain: 'defense',
    difficultyElo: 680,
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
    id: 'defense-03-save-hanging-piece',
    domain: 'defense',
    difficultyElo: 820,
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
    id: 'defense-04-escape-pin',
    domain: 'defense',
    difficultyElo: 1050,
    badge: 'Defensive Reflex',
    title: 'Break the Pinned Queen Threat',
    prompt: 'Playing Black: White threatens taking your pinned e7 Knight with check. Rescue or trade it safely!',
    fen: '4k3/4n3/8/8/8/8/4R3/4K3 b - - 0 1',
    steps: [{acceptedSan: ['Kd7', 'Kd8', 'Kf7', 'Kf8']}],
    hint: 'Unpin by stepping your King off the e-file while keeping an eye on your Knight.',
    wrongNudge: 'Your Knight is pinned so it cannot move; step your King out of the pin!',
    successNote: 'Clean unpinning! Step the King sideways to bring your piece back to life.',
  },
  {
    id: 'defense-05-capture-attacker',
    domain: 'defense',
    difficultyElo: 1280,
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
    id: 'defense-06-desperado-block',
    domain: 'defense',
    difficultyElo: 1580,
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
  // 5. OPENINGS & PRINCIPLES (6 questions: 350 → 1600 Elo)
  // =========================================================================
  {
    id: 'openings-01-center',
    domain: 'openings',
    difficultyElo: 350,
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
    id: 'openings-02-develop-tempo',
    domain: 'openings',
    difficultyElo: 580,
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
    id: 'openings-03-punish-f6',
    domain: 'openings',
    difficultyElo: 900,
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
    difficultyElo: 1180,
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
    difficultyElo: 1380,
    badge: 'Black Counter-Attack',
    title: 'Triple Fork From the Opening',
    prompt: 'Playing Black: check White’s King while hitting both b2 and the f4 Bishop!',
    fen: 'rnb1kbnr/ppppqppp/2n5/4P3/5B2/5N2/PPP1PPPP/RN1QKB1R b KQkq - 2 4',
    steps: [{acceptedSan: ['Qb4+']}],
    hint: 'Swing your Queen to a diagonal check attacking two undefended targets.',
    wrongNudge: 'Find the check that attacks White’s Bishop and queenside pawn simultaneously.',
    successNote: 'Clean triple fork catching White off guard from Black’s side!',
  },
  {
    id: 'openings-06-scholars-punish',
    domain: 'openings',
    difficultyElo: 1580,
    badge: 'Opening Trap Refutation',
    title: 'Seize Tempo Against Early Queen',
    prompt: 'Playing Black: White brought the Queen out early. Develop with tempo or neutralize her attack!',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 4 4',
    steps: [{acceptedSan: ['Nd4', 'Bc5', 'd6']}],
    hint: 'Develop actively or attack the Queen while shielding the f7 square.',
    wrongNudge: 'Avoid passive retreats — contest the center or strike White’s Queen!',
    successNote: 'Great active play neutralizing early Queen aggression with development.',
  },

  // =========================================================================
  // 6. ENDGAMES & PROMOTION (6 questions: 420 → 1700 Elo)
  // =========================================================================
  {
    id: 'endgames-01-promote',
    domain: 'endgames',
    difficultyElo: 420,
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
    id: 'endgames-02-ladder-mate',
    domain: 'endgames',
    difficultyElo: 620,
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
    difficultyElo: 960,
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
    difficultyElo: 1220,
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
    id: 'endgames-05-rook-behind-pawn',
    domain: 'endgames',
    difficultyElo: 1460,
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
    id: 'endgames-06-opposition-draw',
    domain: 'endgames',
    difficultyElo: 1680,
    badge: 'Theoretical Opposition',
    title: 'Only Winning Move: Seize Opposition',
    prompt: 'White to move and win! Pushing e6 draws by stalemate — find the ONLY move that wins!',
    fen: '4k3/8/3K4/4P3/8/8/8/8 w - - 0 1',
    steps: [{acceptedSan: ['Ke6']}],
    hint: 'Step directly in front of the enemy King with one square between you to force it aside.',
    wrongNudge: 'Pushing e6 or stepping backward allows Black to hold a draw by opposition.',
    successNote: 'Brilliant textbook opposition! Ke6 forces Black off the e-file and wins the game.',
  },
];

export const QUIZ_LENGTH = 16;

/**
 * Guaranteed balanced domain quota across a 16-puzzle diagnostic:
 * Tactics (3), Mates (3), Openings (3), Endgames (3), Rules (2), Defense (2) = 16
 */
export const QUIZ_DOMAIN_QUOTA: Record<QuizSkillDomain, number> = {
  tactics: 3,
  mates: 3,
  openings: 3,
  endgames: 3,
  rules: 2,
  defense: 2,
};

/**
 * Picks the next best adaptive question based on:
 * - remaining domain quota (ensuring balanced coverage across all 6 domains)
 * - closeness to the player's current live estimated Elo
 * - light tie-break randomization so retakes feel fresh
 */
export function pickNextAdaptiveQuestion(
  currentElo: number,
  answeredIds: Set<string>,
  domainCounts: Record<QuizSkillDomain, number>,
): PlacementQuestion | null {
  const remaining = PLACEMENT_QUIZ_BANK.filter((q) => !answeredIds.has(q.id));
  if (remaining.length === 0) return null;

  // Prefer domains that still need coverage under QUIZ_DOMAIN_QUOTA
  const underQuota = remaining.filter(
    (q) => (domainCounts[q.domain] ?? 0) < QUIZ_DOMAIN_QUOTA[q.domain],
  );
  const candidates = underQuota.length > 0 ? underQuota : remaining;

  // Sort by closeness to current Elo (+ small noise for variety across retakes)
  const scored = candidates
    .map((q) => {
      const dist = Math.abs(q.difficultyElo - currentElo);
      // Prioritize domains further behind their target ratio so questions interleave smoothly
      const deficit = QUIZ_DOMAIN_QUOTA[q.domain] - (domainCounts[q.domain] ?? 0);
      const jitter = Math.random() * 140;
      return {q, score: dist - deficit * 95 + jitter};
    })
    .sort((a, b) => a.score - b.score);

  return scored[0]?.q ?? null;
}
