import type {ReligionId} from '../types/chess';

export interface ChurchQuote {
  text: string;
  source: string;
}

type QuoteOutcome = 'win' | 'loss' | 'draw';

const SECULAR_QUOTES: Record<QuoteOutcome, ChurchQuote[]> = {
  win: [
    {text: 'The winner is the one who spots the second-to-last mistake.', source: 'Savielly Tartakower'},
    {text: 'Good positions do not win themselves—calm follow-through seals the game.', source: 'José Raúl Capablanca'},
    {text: 'Every tactic rewards a patient eye and steady calculation.', source: 'ChessEon Principle'},
    {text: 'Play the board cleanly, honor your opponent, and celebrate the progress.', source: 'ChessEon Principle'},
  ],
  loss: [
    {text: 'You may learn much more from a game you lose than from a game you win.', source: 'José Raúl Capablanca'},
    {text: 'One setback is simply data for your next breakthrough.', source: 'ChessEon Principle'},
    {text: 'Every grandmaster once missed the very same fork. Review it and grow stronger.', source: 'ChessEon Principle'},
    {text: 'Pause, breathe, check the blunder, and come back sharper.', source: 'ChessEon Principle'},
  ],
  draw: [
    {text: 'A hard-fought draw proves both sides respected the truth of the position.', source: 'ChessEon Principle'},
    {text: 'Balance on the board reflects poise under pressure.', source: 'ChessEon Principle'},
    {text: 'Neither side yielded—shake hands on a solid battle.', source: 'ChessEon Principle'},
  ],
};

const RELIGION_QUOTES: Partial<Record<ReligionId, Record<QuoteOutcome, ChurchQuote[]>>> = {
  christian: {
    win: [
      {text: 'Whatever you do, work at it with all your heart, with joy and gratitude.', source: 'Colossians 3:23'},
      {text: 'Wisdom is more precious than rubies; steady judgment shines in victory.', source: 'Proverbs 3:15'},
      {text: 'Finish the race well and encourage the friend across the board.', source: '2 Timothy 4:7'},
    ],
    loss: [
      {text: 'Though the righteous fall seven times, they rise again with fresh courage.', source: 'Proverbs 24:16'},
      {text: 'Be strong and courageous; every lesson shapes tomorrow’s strength.', source: 'Joshua 1:9'},
      {text: 'Patience produces character, and character produces hope.', source: 'Romans 5:3–4'},
    ],
    draw: [
      {text: 'If it is possible, live at peace with everyone.', source: 'Romans 12:18'},
      {text: 'Iron sharpens iron, and a good opponent sharpens your game.', source: 'Proverbs 27:17'},
    ],
  },
  islam: {
    win: [
      {text: 'Tie your camel first, then trust—sound preparation brings sweet victory.', source: 'Classical Wisdom'},
      {text: 'True excellence is acting with grace and humility even when ahead.', source: 'Shatranj Tradition'},
    ],
    loss: [
      {text: 'Indeed, with hardship comes ease. Reflect calmly and try again.', source: 'Surah Ash-Sharh 94:6'},
      {text: 'Patience and perseverance carry the heart through every tough endgame.', source: 'Classical Tradition'},
    ],
    draw: [
      {text: 'Balance is the hallmark of a wise strategist.', source: 'Al-Suli Tradition'},
      {text: 'A respectful draw leaves both players sharper than before.', source: 'Shatranj Hospitality'},
    ],
  },
  judaism: {
    win: [
      {text: 'Who is wise? One who learns from every person and every game.', source: 'Pirkei Avot 4:1'},
      {text: 'Sound counsel and careful calculation guide a strong hand.', source: 'Proverbs 20:18'},
    ],
    loss: [
      {text: 'You are not required to finish the work, yet never stop learning from it.', source: 'Pirkei Avot 2:16'},
      {text: 'Stumbling on a square teaches the eye to see twice as clearly next time.', source: 'Study Tradition'},
    ],
    draw: [
      {text: 'Where there is balance and honest debate, truth stays close.', source: 'Talmudic Spirit'},
    ],
  },
  buddhism: {
    win: [
      {text: 'Clear attention in the present move opens the path naturally.', source: 'Dharma Reflection'},
      {text: 'Win without arrogance; keep the mind calm and spacious.', source: 'Mindful Chess'},
    ],
    loss: [
      {text: 'Notice the mistake gently without judgment, and begin the next breath fresh.', source: 'Mindful Chess'},
      {text: 'Every attachment to the last move hides the best move on the board.', source: 'Dharma Reflection'},
    ],
    draw: [
      {text: 'Equanimity in a balanced position is its own quiet victory.', source: 'Middle Way'},
    ],
  },
  hinduism: {
    win: [
      {text: 'Clarity of action leads to harmony across the sixty-four squares.', source: 'Chaturanga Spirit'},
      {text: 'Focus on playing the right move with steadiness and poise.', source: 'Bhagavad Gita Theme'},
    ],
    loss: [
      {text: 'You have control over your effort and study, never over the outcome alone.', source: 'Bhagavad Gita Theme'},
      {text: 'Each challenging game strengthens insight and patience.', source: 'Chaturanga Spirit'},
    ],
    draw: [
      {text: 'Evenness of mind in victory, draw, or defeat marks a steady player.', source: 'Bhagavad Gita Theme'},
    ],
  },
  sikhism: {
    win: [
      {text: 'Walk forward in high spirits, with courage and respect for your opponent.', source: 'Chardi Kala'},
      {text: 'Truthful focus and fair play honor every move.', source: 'Sikh Tradition'},
    ],
    loss: [
      {text: 'Keep Chardi Kala—ever-rising optimism—after every tough match.', source: 'Sikh Tradition'},
      {text: 'A brave learner greets every setback as a step toward mastery.', source: 'Sikh Tradition'},
    ],
    draw: [
      {text: 'Stand firm in fairness and greet an equal opponent with warmth.', source: 'Sikh Tradition'},
    ],
  },
  indigenous: {
    win: [
      {text: 'Honor the path, the pieces, and the neighbor who sat across from you.', source: 'Circle Wisdom'},
      {text: 'Patient watching sees what hurried hands overlook.', source: 'Elder Teaching'},
    ],
    loss: [
      {text: 'The river bends around stones and still reaches the sea.', source: 'Elder Teaching'},
      {text: 'Every game teaches us how to listen more closely next time.', source: 'Circle Wisdom'},
    ],
    draw: [
      {text: 'Two balanced paths meet in respect around the same circle.', source: 'Circle Wisdom'},
    ],
  },
};

export function getRandomChurchQuote(
  outcome: QuoteOutcome,
  religion: ReligionId = 'secular',
): ChurchQuote {
  const byReligion = RELIGION_QUOTES[religion] ?? SECULAR_QUOTES;
  const pool = byReligion[outcome] ?? SECULAR_QUOTES[outcome];
  if (!pool || pool.length === 0) {
    return SECULAR_QUOTES.win[0];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
