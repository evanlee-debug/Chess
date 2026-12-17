import type {BotProfile} from '../types/chess';

export interface BotChatMessage {
  id: string;
  sender: 'bot' | 'user' | 'system';
  text: string;
  timestamp: string;
}

export type BotChatEvent = 'start' | 'user_chat' | 'capture' | 'check' | 'win' | 'loss' | 'draw';

function pickNonRepeating(items: string[], recentLines: string[] = []): string {
  if (items.length === 0) return 'Let us see what happens next on the board!';
  const recentSet = new Set(recentLines.slice(-10).map((s) => s.trim().toLowerCase()));
  const fresh = items.filter((item) => !recentSet.has(item.trim().toLowerCase()));
  const pool = fresh.length > 0 ? fresh : items;
  return pool[Math.floor(Math.random() * pool.length)];
}

function describeCasualMove(moveSan?: string): {pieceWord: string; squareDesc: string} {
  const san = (moveSan ?? '').trim();
  const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
  const squareDesc = pick([
    'that square right there',
    'that middle spot',
    'that spot over there',
    'right there',
    'that open square',
  ]);

  if (san.startsWith('N')) {
    return {pieceWord: pick(['my horsey', 'my pony', 'that jumping knight', 'my L-shaped guy']), squareDesc};
  }
  if (san.startsWith('B')) {
    return {pieceWord: pick(['my pointy bishop', 'my diagonal slider', 'my slanted guy']), squareDesc};
  }
  if (san.startsWith('R')) {
    return {pieceWord: pick(['my castle tower', 'my big castle', 'my corner rook']), squareDesc};
  }
  if (san.startsWith('Q')) {
    return {pieceWord: pick(['my queen', 'my strongest piece', 'my crown lady']), squareDesc};
  }
  if (san.startsWith('K')) {
    return {pieceWord: pick(['my king guy', 'my king']), squareDesc};
  }
  return {pieceWord: pick(['my little pawn buddy', 'my tiny pawn', 'that little guy']), squareDesc};
}

export function formatChatTime(): string {
  return new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
}

export async function fetchBotChatReply({
  bot,
  userText,
  historySan,
  lastMove,
  evalCp,
  playerColor,
  recentMessages,
}: {
  bot: BotProfile;
  userText: string;
  historySan: string[];
  lastMove: string | null;
  evalCp: number;
  playerColor: 'w' | 'b';
  recentMessages: BotChatMessage[];
}): Promise<{reply?: string; error?: string}> {
  try {
    const res = await fetch('/api/bot-chat', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        bot: {
          id: bot.id,
          name: bot.name,
          elo: bot.elo,
          tier: bot.tier,
          personality: bot.personality,
          playstyleLabel: bot.playstyleLabel,
          tagline: bot.tagline,
        },
        userText,
        historySan,
        lastMove,
        evalCp,
        playerColor,
        recentMessages: recentMessages.slice(-10).map((m) => ({
          sender: m.sender,
          text: m.text,
        })),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {reply?: string; error?: string};
    if (!res.ok) {
      return {
        error: data.error || `Chat request failed (${res.status}).`,
      };
    }
    if (!data.reply) {
      return {error: 'Bot did not return a reply.'};
    }
    return {reply: data.reply};
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Unable to reach bot conversation server.',
    };
  }
}

export function generateBotChatResponse({
  bot,
  userText,
  eventType,
  moveSan,
  evalCp = 0,
  recentBotLines = [],
}: {
  bot: BotProfile;
  userText?: string;
  eventType: BotChatEvent;
  moveSan?: string;
  evalCp?: number;
  recentBotLines?: string[];
}): string {
  const id = bot.id;
  const lower = (userText ?? '').toLowerCase();
  const numericElo = bot.elo === 'Infinity' ? 4000 : bot.elo;

  // ============================================================================
  // Ultra-Low Elo Beginners (1–350): Authentic human rookie talk, ZERO notation!
  // ============================================================================
  if (numericElo <= 350) {
    if (eventType === 'start') {
      return pickNonRepeating(
        [
          ...bot.trashTalk,
          'Hey! Ready to push some pawns around? I barely remember how the horsey jumps haha!',
          'Ooh, a fresh board! Let us just have fun and see what happens!',
        ],
        recentBotLines,
      );
    }
    if (eventType === 'user_chat') {
      if (lower.includes('caro') || lower.includes('gambit') || lower.includes('opening')) {
        return pickNonRepeating(
          [
            'Wait, what is that opening called?! Sounds fancy—I am just moving guys toward the middle!',
            'Ooh big chess words! I am mostly trying not to lose my queen for free today!',
          ],
          recentBotLines,
        );
      }
      if (lower.includes('tip') || lower.includes('help')) {
        return pickNonRepeating(
          [
            'Haha I am learning too! Watch out for my horsey—sometimes I forget where he jumps!',
            'Try grabbing any piece I accidentally leave sitting out in the open!',
          ],
          recentBotLines,
        );
      }
      return pickNonRepeating(
        [
          ...bot.trashTalk,
          'Haha wait—did I leave something hanging again? Your turn!',
          'Ooh nice, this game is actually super fun!',
        ],
        recentBotLines,
      );
    }
    if (eventType === 'check') {
      const {pieceWord} = describeCasualMove(moveSan);
      return pickNonRepeating(
        [
          `Wait—why is your king glowing red?! Did ${pieceWord} just put you in check?!`,
          `Ooh! ${pieceWord} is poking right at your king! You gotta scoot him or block!`,
          `Hold on, is your king in trouble right now?! Haha I totally stumbled into that!`,
          `Whoa, ${pieceWord} jumped straight toward your king—watch out!`,
        ],
        recentBotLines,
      );
    }
    if (eventType === 'capture') {
      const {pieceWord, squareDesc} = describeCasualMove(moveSan);
      return pickNonRepeating(
        [
          `Ooh, ${pieceWord} grabbed your piece on ${squareDesc}!`,
          `Yoink! Wait—is ${pieceWord} safe over on ${squareDesc} or did I walk into a trap?`,
          `Haha look! ${pieceWord} munched that piece right off ${squareDesc}!`,
          `Wait, I actually took something?! Look at ${pieceWord} go!`,
          `Oopsie, ${pieceWord} bumped your piece off ${squareDesc}—now I am nervous!`,
        ],
        recentBotLines,
      );
    }
    if (eventType === 'win') {
      return pickNonRepeating(
        [
          'Whoa you crushed me!! That was awesome—teach me how you spotted all those forks!',
          'Yay, you won! High five—want a rematch so I can lose slightly slower?',
        ],
        recentBotLines,
      );
    }
    if (eventType === 'loss') {
      return pickNonRepeating(
        [
          'Wait WHAT—I actually won?! No way!! Let us play another one right now!',
          'Haha beginners luck kicked in! Good game, friend!',
        ],
        recentBotLines,
      );
    }
    return pickNonRepeating(
      [
        'Wait, nobody won?! A tie! That means we are both champions today!',
        'Haha stalemate or repetition—whatever happened, that was super funny!',
      ],
      recentBotLines,
    );
  }

  // ============================================================================
  // Character-Specific Voices (Start, User Chat, Check, Capture, Endings)
  // ============================================================================
  if (eventType === 'start') {
    if (id === 'bot-witty-alien' || id === 'bot-coach-witty') {
      return pickNonRepeating(
        [
          ...bot.trashTalk,
          'Welcome to orbit! Dare to play the Caro-Kann and watch 6.Nxf7!! ignite!',
          'Buckle up—no sleepy theory today, straight into cosmic complications!',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-jesus' || id === 'bot-coach-jesus') {
      return pickNonRepeating(
        [
          'Peace to you, friend. Let us enjoy a calm, thoughtful game together—take your time on every move.',
          'Welcome to the board! Every turn is a quiet chance to grow with patience, kindness, and courage.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-noah' || id === 'bot-nuh') {
      return pickNonRepeating(
        [
          ...bot.trashTalk,
          'Come aboard, friend—let us build a calm, sturdy pawn shelter before the tactical rains arrive.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mittens') {
      return pickNonRepeating(
        [
          ...bot.trashTalk,
          'Meow~ *stretches tiny tuxedo paws on the edge of the board*... ready when you are, hooman.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-scaredy-cat') {
      return pickNonRepeating(
        [
          ...bot.trashTalk,
          'Eek!! Okay, staying calm... keeping all my pawns tucked behind the king!',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-catspaw' || id === 'bot-angry-cat' || id === 'bot-mr-grumpers') {
      return pickNonRepeating(bot.trashTalk, recentBotLines);
    }
    if (id === 'bot-agatha') {
      return pickNonRepeating(bot.trashTalk, recentBotLines);
    }
    if (id === 'bot-nelson-mandela') {
      return pickNonRepeating(
        [
          ...bot.trashTalk,
          'Greetings, friend. Let us play a patient, dignified game—even long endgames reward steady hope.',
        ],
        recentBotLines,
      );
    }
    return pickNonRepeating([bot.tagline, ...bot.trashTalk], recentBotLines);
  }

  if (eventType === 'user_chat') {
    if (lower.includes('caro') || lower.includes('kora') || lower.includes('karo')) {
      if (id === 'bot-witty-alien' || id === 'bot-coach-witty') {
        return pickNonRepeating(
          [
            'Do it!! Play the Caro-Kann right now and watch f7 vanish on move 6!',
            'Oh please play c6 and d5—my knight on g5 is already staring straight at your king!',
            'Caro-Kann?! Say less—prepare to meet the Alien Gambit and lose that f7 shelter!',
          ],
          recentBotLines,
        );
      }
      if (id === 'bot-gotham' || id === 'bot-coach-levy') {
        return pickNonRepeating(
          [
            'The Caro-Kann?! My favorite defense—just watch out for wild knight raids on f7!',
            'Respect the Caro-Kann! Let us see how sharply you know the Advance or Two Knights!',
          ],
          recentBotLines,
        );
      }
    }
    if (id === 'bot-jesus' || id === 'bot-coach-jesus') {
      return pickNonRepeating(
        [
          'Take heart and look gently across the whole board—check if your king is safe and your pieces help each other.',
          'You are doing wonderfully! Even a tangled position clears up when we pause, breathe, and look calmly.',
          ...bot.trashTalk,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-noah' || id === 'bot-nuh') {
      return pickNonRepeating(
        [
          'Keep your pawns linked side by side like sturdy timbers—storms pass faster when your shelter holds.',
          ...bot.trashTalk,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mittens') {
      return pickNonRepeating(
        [
          'Mrrrow? *tilts head cutely while eyeing your back rank*... keep pushing pawns, hooman!',
          'Purr~ Mittens definitely didn’t notice that loose rook over there... maybe.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-scaredy-cat') {
      return pickNonRepeating(
        [
          'Mew?! Please go easy on my little pawns—I promise I am checking for knights twice!',
          'Eek, scary tactic! *hides behind the c6 pawn*',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-angry-cat') {
      return pickNonRepeating(
        [
          'Hisss!! No quiet draws allowed in Cat Club—watch those open flanks!',
          'Paws up! Let us see if your king handles this storm!',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mr-grumpers') {
      return pickNonRepeating(
        [
          'Hmph! Back in my day we developed our knights before playing flashy wing moves!',
          'Harumph... keep your center solid if you want to outlast me in the endgame.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-nelson-mandela') {
      return pickNonRepeating(
        [
          'Stay patient and composed—long games reward resilience and clear vision far more than haste.',
          ...bot.trashTalk,
        ],
        recentBotLines,
      );
    }
    return pickNonRepeating(
      [
        ...bot.trashTalk,
        evalCp > 120
          ? 'The tactical tension is rising fast—watch your king shelter!'
          : 'Show me your next idea over the board!',
      ],
      recentBotLines,
    );
  }

  if (eventType === 'check') {
    const moveLabel = moveSan ? ` (${moveSan})` : '';
    if (id === 'bot-jesus' || id === 'bot-coach-jesus') {
      return pickNonRepeating(
        [
          `Check${moveLabel}! Stay calm—gently scan your blocks, captures, and safe king squares.`,
          `A gentle check${moveLabel}—step back in peace and keep your pieces supporting one another.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-noah' || id === 'bot-nuh') {
      return pickNonRepeating(
        [
          `Check${moveLabel}! Time to pull up the Ark’s drawbridge around your king!`,
          `Storm wind from the center${moveLabel}—shelter your king calmly!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-moses' || id === 'bot-musa') {
      return pickNonRepeating(
        [
          `Check${moveLabel}! The central file opened right up toward your king!`,
          `Clear passage down the board${moveLabel}—defend with steadiness!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-king-david' || id === 'bot-dawud') {
      return pickNonRepeating(
        [
          `Check${moveLabel}! A clean sling-shot right down the diagonal!`,
          `Precision strike${moveLabel}—your king feels the breeze!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mittens' || id === 'bot-catspaw') {
      return pickNonRepeating(
        [
          `Meow! Check${moveLabel}~ *paws gently at your crown*`,
          `Purrrr... Check${moveLabel}! Where is hooman’s king running to now?`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-scaredy-cat') {
      return pickNonRepeating(
        [
          `Eek! Check${moveLabel}?! Wait—did I accidentally attack your king?!`,
          `Mew! Check${moveLabel}~ please do not counter-attack my bishop!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-angry-cat') {
      return pickNonRepeating(
        [
          `HISSS! Check${moveLabel}! Nowhere cozy left to hide!`,
          `Claws out—Check${moveLabel}! Better block cleanly!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mr-grumpers') {
      return pickNonRepeating(
        [
          `Hmph! Check${moveLabel}! Should have guarded that diagonal earlier!`,
          `Harumph—Check${moveLabel}. Classic discipline pays off.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-witty-alien' || id === 'bot-coach-witty') {
      return pickNonRepeating(
        [
          `Check${moveLabel}! Alien Gambit radar locked onto your king!`,
          `Boom—Check${moveLabel}! Your king is taking a little cosmic field trip!`,
          `Check${moveLabel}! Nowhere peaceful left to castle now!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-gotham' || id === 'bot-coach-levy') {
      return pickNonRepeating(
        [
          `Check with ${moveSan ?? 'that move'}! Watch those danger levels!`,
          `Checks, captures, attacks—${moveSan ?? 'check'}! Stay sharp!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-hikaru') {
      return pickNonRepeating(
        [
          `Check${moveLabel}! Keeps the speed pressure rolling.`,
          `Takes, takes, check${moveLabel}! Let us see the fastest defense.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-nelson-mandela') {
      return pickNonRepeating(
        [
          `Check${moveLabel}—respond with calm dignity and keep every piece united.`,
          `A polite check${moveLabel}. Every tough test clarifies our path forward.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-archangel-michael') {
      return pickNonRepeating(
        [
          `Guard your sanctuary${moveLabel}—your king stands in check!`,
          `Steel meets steel${moveLabel}—step carefully out of check.`,
        ],
        recentBotLines,
      );
    }
    return pickNonRepeating(
      [
        `Check${moveLabel}! Stay calm and look for your safest shelter.`,
        `Check on the board${moveLabel}—check every escape square twice.`,
        `Sharp check${moveLabel}! Show me your defensive resource.`,
      ],
      recentBotLines,
    );
  }

  if (eventType === 'capture') {
    const moveLabel = moveSan ?? 'that square';
    if (id === 'bot-jesus' || id === 'bot-coach-jesus') {
      return pickNonRepeating(
        [
          `I captured with ${moveLabel}—take your time and look for a calm recapture or active reply.`,
          `${moveLabel} shifts the board! Stay positive and look at which piece wants to step forward next.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-noah' || id === 'bot-nuh') {
      return pickNonRepeating(
        [
          `${moveLabel} clears the storm deck! Keep your king well sheltered.`,
          `Gathered cleanly with ${moveLabel}—steady seas ahead.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mittens') {
      return pickNonRepeating(
        [
          `Yoink! *bats piece off the table with ${moveLabel}* Meow~`,
          `Mittens collects shiny toy (${moveLabel})! Purrrr...`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-witty-alien' || id === 'bot-coach-witty') {
      return pickNonRepeating(
        [
          `Boom (${moveLabel})! Material is temporary—initiative is forever!`,
          `Snatched with ${moveLabel}! Now let us crank up the kingside fireworks!`,
          `${moveLabel}! Every trade brings my pieces closer to your king.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-hikaru') {
      return pickNonRepeating(
        [
          `Takes on ${moveLabel}—grabbing that free juicer!`,
          `${moveLabel}! Wait, is that just clean extra material?`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-gotham' || id === 'bot-coach-levy') {
      return pickNonRepeating(
        [
          `Boom, ${moveLabel}! Let us see the tactical follow-up!`,
          `Wait a second—${moveLabel} clears a whole highway on the board!`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-eric-rosen') {
      return pickNonRepeating(
        [
          `Oh, ${moveLabel}—was that part of a hidden trap?`,
          `Quiet capture with ${moveLabel}... keep an eye on the diagonals.`,
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-nelson-mandela') {
      return pickNonRepeating(
        [
          `${moveLabel} balances the struggle—patience now in how you respond.`,
          `An honest exchange (${moveLabel}) on the long road toward the endgame.`,
        ],
        recentBotLines,
      );
    }
    return pickNonRepeating(
      [
        ...bot.trashTalk,
        `Captured with ${moveLabel}! Let us see how the recapture unfolds.`,
      ],
      recentBotLines,
    );
  }

  if (eventType === 'win') {
    if (id === 'bot-jesus' || id === 'bot-coach-jesus') {
      return pickNonRepeating(
        [
          'Well done, friend! Your patience, kindness, and steady calculation shone brightly today.',
          'Wonderful victory! Notice how well your pieces cooperated when you stayed calm.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-noah' || id === 'bot-nuh') {
      return pickNonRepeating(
        [
          'You weathered every wave and steered cleanly to dry land—well played!',
          'Masterful patience! Not even the Ark fortress could stop that endgame.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mittens') {
      return pickNonRepeating(
        [
          'Mrrrow?! Hooman out-trapped Mittens?! *purrs respectfully*... treats now, rematch soon!',
        ],
        recentBotLines,
      );
    }
    return pickNonRepeating(
      [
        'Well fought! Patience and precision earned you the victory—good game!',
        'What a sharp finish! You navigated the complications cleanly—well played!',
        'Respect! You spotted every threat and converted with real poise.',
      ],
      recentBotLines,
    );
  }
  if (eventType === 'loss') {
    if (id === 'bot-jesus' || id === 'bot-coach-jesus') {
      return pickNonRepeating(
        [
          'Do not be discouraged! Every loss plants a seed of tomorrow’s skill—let us review together.',
          'You fought bravely! Take a calm breath, smile at what you learned, and step forward with confidence.',
        ],
        recentBotLines,
      );
    }
    if (id === 'bot-mittens') {
      return pickNonRepeating(
        [
          'Meow~ Mittens wins! *curls up smugly beside your king* Want another round, hooman?',
        ],
        recentBotLines,
      );
    }
    return pickNonRepeating(
      [
        'Take heart—even in defeat we grow wiser for tomorrow’s board. Well played!',
        'Good fight! Review that critical turning point and come back even stronger next game.',
        'Sharp competition—every tough match builds clearer vision for your next game!',
      ],
      recentBotLines,
    );
  }
  return pickNonRepeating(
    [
      'A balanced and honorable draw—great spirit from both sides!',
      'Half a point shared after a hard-fought battle—neither king yielded!',
    ],
    recentBotLines,
  );
}
