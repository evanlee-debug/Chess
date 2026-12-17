import type {BotProfile} from '../types/chess';

const VOICE_STORAGE_KEY = 'chess-church-bot-voice-v1';
const MAX_AUDIO_CACHE = 48;
const SERVER_TTS_COOLDOWN_MS = 10 * 60 * 1000;

const audioCache = new Map<string, string>();
let currentAudio: HTMLAudioElement | null = null;
let activeController: AbortController | null = null;
let pendingSpeechTimer: number | null = null;
let playbackSeq = 0;
let serverTtsCooldownUntil = 0;
let cachedVoices: SpeechSynthesisVoice[] = [];

function refreshSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (list.length > 0) {
      cachedVoices = list;
    }
  } catch {
    // ignore speech engine errors
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshSpeechVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshSpeechVoices);
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    (typeof Audio !== 'undefined' || 'speechSynthesis' in window)
  );
}

export function loadBotVoiceEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(VOICE_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveBotVoiceEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(VOICE_STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}

export function stopBotVoice(): void {
  playbackSeq += 1;
  if (pendingSpeechTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingSpeechTimer);
    pendingSpeechTimer = null;
  }
  if (activeController) {
    activeController.abort();
    activeController = null;
  }
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore cleanup errors
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech cleanup errors
    }
  }
}

export function normalizeChessTextForSpeech(raw: string): string {
  let text = raw
    .replace(/\u221E/g, 'infinity')
    .replace(/[*~_]/g, '')
    .replace(/[·•]/g, ' ')
    .replace(/!!|\!\?|\?\!|\?\?/g, '')
    .replace(/\bO-O-O\b/g, 'castles queenside')
    .replace(/\bO-O\b/g, 'castles kingside');

  // Expand move notation like 6.Nxf7+ or Qxf2# or 1...g5 into spoken phrasing
  text = text.replace(/\b\d+\.\.\./g, '');
  text = text.replace(
    /\b(\d+)\.\s*([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)/g,
    '$2',
  );

  const pieceWords: Record<string, string> = {
    K: 'king',
    Q: 'queen',
    R: 'rook',
    B: 'bishop',
    N: 'knight',
  };

  text = text.replace(
    /\b([KQRBN])(x?)([a-h][1-8])(\+|#)?\b/g,
    (_m, p: string, cap: string, sq: string, chk?: string) => {
      const pName = pieceWords[p] ?? p;
      const action = cap === 'x' ? ' takes ' : ' to ';
      const suffix = chk === '#' ? ', checkmate' : chk === '+' ? ', check' : '';
      return `${pName}${action}${sq}${suffix}`;
    },
  );

  // Pawn captures like exf5 or d4+
  text = text.replace(
    /\b([a-h])x([a-h][1-8])(\+|#)?\b/g,
    (_m, file: string, sq: string, chk?: string) =>
      `${file} takes ${sq}${chk === '#' ? ', checkmate' : chk === '+' ? ', check' : ''}`,
  );

  return text.replace(/\s+/g, ' ').trim();
}

const FEMALE_BOT_IDS = new Set([
  'bot-mother-anna',
  'bot-winona',
  'bot-sister-sara',
  'bot-humpy',
  'bot-coach-tania',
  'bot-queen-esther',
  'bot-deborah',
  'bot-ruth',
  'bot-miriam',
  'bot-mary-nazareth',
  'bot-mary-magdalene',
  'bot-sheba',
  'bot-rosa-parks',
  'bot-maya-angelou',
  'bot-katherine-johnson',
  'bot-sojourner-truth',
  'bot-ada-lovelace',
  'bot-hypatia',
  'bot-malala',
  'bot-queen-nzinga',
  'bot-cleopatra',
  'bot-judit-polgar',
  'bot-coach-judit',
  'bot-fatima-fihri',
  'bot-khadija',
  'bot-aisha',
  'bot-gargi',
  'bot-mirabai',
  'bot-mai-bhago',
  'bot-mata-khivi',
  'bot-wilma-mankiller',
  'bot-beruriah',
  'bot-hannah-senesh',
  'bot-hua-mulan',
  'bot-botez',
  'bot-coach-claire',
  'bot-st-joan',
  'bot-wendy',
  'bot-isla',
  'bot-elani',
  'bot-frida-kahlo',
  'bot-harriet-tubman',
  'bot-sacagawea',
  'bot-murasaki',
  'bot-sor-juana',
  'bot-seondeok',
  'bot-marie-curie',
  'bot-zuri',
  'bot-mae',
  'bot-elena-club',
  'bot-jade',
  'bot-isabel',
  'bot-laura',
  'bot-julia',
  'bot-agatha',
  'bot-mina',
  'bot-dasha',
  'bot-keiko',
  'bot-fatima-club',
  'bot-coach-anna',
  'bot-coach-rudolf',
  'bot-coach-dina',
  'bot-coach-sloane',
  'bot-coach-mae',
  'bot-coach-nadia',
  'bot-coach-botez',
  'bot-blindfold-mae',
  'bot-hou-yifan',
  'bot-sara-khadem',
  'bot-naomi-osaka',
  'bot-maya-moore',
  'bot-pokimane',
  'bot-qtcinderella',
  'bot-neeko',
  'bot-fuslie',
  'bot-tina',
  'bot-clairo',
  'bot-elo-8',
  'bot-elo-50',
  'bot-elo-150',
  'bot-elo-200',
  'bot-wangari-maathai',
  'bot-florence-nightingale',
  'bot-deborah',
  'bot-aunt-passant',
  'bot-cassie-ling',
]);

function getPersonaVoiceStyle(bot: BotProfile): {
  gender: 'female' | 'male' | 'youth' | 'cat';
  rate: number;
  pitch: number;
} {
  const id = bot.id;
  if (
    id === 'bot-mittens' ||
    id === 'bot-scaredy-cat' ||
    id === 'bot-catspaw' ||
    id === 'bot-angry-cat'
  ) {
    return {
      gender: 'cat',
      rate: id === 'bot-angry-cat' ? 1.14 : 1.05,
      pitch: id === 'bot-angry-cat' ? 1.24 : 1.32,
    };
  }
  if (id === 'bot-mr-grumpers') {
    return {gender: 'male', rate: 0.92, pitch: 0.84};
  }
  if (FEMALE_BOT_IDS.has(id)) {
    return {
      gender: 'female',
      rate: id === 'bot-botez' || id === 'bot-coach-claire' ? 1.08 : 0.99,
      pitch: id === 'bot-mother-anna' ? 1.02 : 1.14,
    };
  }
  if (
    id === 'bot-witty-alien' ||
    id === 'bot-coach-witty' ||
    id === 'bot-hikaru' ||
    id === 'bot-gotham' ||
    id === 'bot-coach-levy' ||
    id === 'bot-coach-chessbrah'
  ) {
    return {gender: 'male', rate: 1.1, pitch: 1.03};
  }
  if (
    id === 'bot-wayne' ||
    id === 'bot-juan' ||
    id === 'bot-filip' ||
    id.startsWith('bot-elo-') ||
    id === 'bot-martin' ||
    id === 'bot-mateo'
  ) {
    return {gender: 'youth', rate: 1.06, pitch: 1.12};
  }
  if (
    id === 'bot-jesus' ||
    id === 'bot-coach-jesus' ||
    id === 'bot-noah' ||
    id === 'bot-nuh' ||
    id === 'bot-buddha' ||
    id === 'bot-nelson-mandela' ||
    id === 'bot-coach-mandela' ||
    id === 'bot-gandhi' ||
    id === 'bot-coach-gandhi'
  ) {
    return {gender: 'male', rate: 0.93, pitch: 0.93};
  }
  if (
    id === 'bot-elder-joseph' ||
    id === 'bot-sitting-bull' ||
    id === 'bot-chief-seattle' ||
    id === 'bot-moses' ||
    id === 'bot-archangel-michael' ||
    id === 'bot-wally'
  ) {
    return {gender: 'male', rate: 0.9, pitch: 0.85};
  }
  return {gender: 'male', rate: 1.0, pitch: 0.97};
}

function selectEnglishVoice(
  voices: SpeechSynthesisVoice[],
  gender: 'female' | 'male' | 'youth' | 'cat',
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const englishVoices = voices.filter((v) => /^en[-_]/i.test(v.lang) || v.lang === 'en');
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  const femaleHints =
    /(samantha|victoria|karen|moira|tessa|fiona|veena|zira|aria|jenny|sonia|libby|female|google us english|google uk english female)/i;
  const maleHints =
    /(daniel|alex|fred|oliver|george|arthur|david|mark|guy|ryan|male|google uk english male)/i;

  if (gender === 'female' || gender === 'cat') {
    const match = pool.find((v) => femaleHints.test(v.name));
    if (match) return match;
  } else if (gender === 'male') {
    const match = pool.find((v) => maleHints.test(v.name));
    if (match) return match;
  }
  return pool[0] ?? null;
}

function speakWithBrowserSpeech(
  spokenText: string,
  bot: BotProfile,
  seq: number,
  volume = 0.9,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const style = getPersonaVoiceStyle(bot);

  // Brief yield after speechSynthesis.cancel() so Chromium engines reliably play the next utterance.
  pendingSpeechTimer = window.setTimeout(() => {
    pendingSpeechTimer = null;
    if (seq !== playbackSeq) return;
    try {
      const voices = refreshSpeechVoices();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      const voice = selectEnglishVoice(voices, style.gender);
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || 'en-US';
      utterance.rate = style.rate;
      utterance.pitch = style.pitch;
      utterance.volume = Math.max(0.15, Math.min(1, volume));
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis runtime failures
    }
  }, 55);
}

function playDataUrl(dataUrl: string, seq: number, volume = 0.94): void {
  if (seq !== playbackSeq) return;
  const audio = new Audio(dataUrl);
  audio.volume = Math.max(0.1, Math.min(1, volume));
  currentAudio = audio;
  audio.onended = () => {
    if (currentAudio === audio) {
      currentAudio = null;
    }
  };
  void audio.play().catch(() => {
    if (currentAudio === audio) {
      currentAudio = null;
    }
  });
}

function cacheAudioDataUrl(key: string, dataUrl: string): void {
  if (audioCache.size >= MAX_AUDIO_CACHE) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(key, dataUrl);
}

export function speakBotLine(
  text: string,
  bot: BotProfile,
  options?: {enabled?: boolean; soundEnabled?: boolean; volume?: number},
): void {
  if (!isSpeechSupported()) return;
  if (options?.enabled === false || options?.soundEnabled === false) return;

  const spokenText = normalizeChessTextForSpeech(text);
  if (!spokenText) return;

  const volume = options?.volume ?? 0.92;
  stopBotVoice();
  const seq = playbackSeq;
  const cacheKey = `${bot.id}::${spokenText}`;
  const cached = audioCache.get(cacheKey);
  if (cached) {
    playDataUrl(cached, seq, volume);
    return;
  }

  if (Date.now() < serverTtsCooldownUntil) {
    speakWithBrowserSpeech(spokenText, bot, seq, volume);
    return;
  }

  const controller = new AbortController();
  activeController = controller;

  void (async () => {
    try {
      const response = await fetch('/api/bot-tts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        signal: controller.signal,
        body: JSON.stringify({
          text: spokenText,
          bot: {
            id: bot.id,
            name: bot.name,
            tier: bot.tier,
            personality: bot.personality,
          },
        }),
      });

      if (!response.ok) {
        if (response.status === 429 || response.status === 503) {
          serverTtsCooldownUntil = Date.now() + SERVER_TTS_COOLDOWN_MS;
        }
        speakWithBrowserSpeech(spokenText, bot, seq, volume);
        return;
      }

      const data = (await response.json()) as {
        audioBase64?: string;
        mimeType?: string;
        fallback?: 'browser';
      };
      if (seq !== playbackSeq) return;

      if (data.fallback === 'browser' || !data.audioBase64) {
        serverTtsCooldownUntil = Date.now() + SERVER_TTS_COOLDOWN_MS;
        speakWithBrowserSpeech(spokenText, bot, seq, volume);
        return;
      }

      const mimeType = data.mimeType || 'audio/wav';
      const dataUrl = `data:${mimeType};base64,${data.audioBase64}`;
      cacheAudioDataUrl(cacheKey, dataUrl);
      playDataUrl(dataUrl, seq, volume);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (seq === playbackSeq) {
        speakWithBrowserSpeech(spokenText, bot, seq, volume);
      }
    } finally {
      if (activeController === controller) {
        activeController = null;
      }
    }
  })();
}
