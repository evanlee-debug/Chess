import type {BotProfile} from '../types/chess';

const VOICE_STORAGE_KEY = 'chess-church-bot-voice-v1';
const MAX_AUDIO_CACHE = 48;
const SERVER_TTS_COOLDOWN_MS = 2 * 60 * 1000;

const audioCache = new Map<string, string>();
let currentAudio: HTMLAudioElement | null = null;
let activeController: AbortController | null = null;
let pendingSpeechTimer: number | null = null;
let playbackSeq = 0;
let serverTtsCooldownUntil = 0;
let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesWaiters: Array<(voices: SpeechSynthesisVoice[]) => void> = [];

function refreshSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (list.length > 0) {
      cachedVoices = list;
      if (voicesWaiters.length > 0) {
        const waiters = voicesWaiters.splice(0, voicesWaiters.length);
        for (const fn of waiters) fn(list);
      }
    }
  } catch {
    // ignore speech engine errors
  }
  return cachedVoices;
}

function getVoicesReady(timeoutMs = 350): Promise<SpeechSynthesisVoice[]> {
  const existing = refreshSpeechVoices();
  if (existing.length > 0) return Promise.resolve(existing);
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = (voices: SpeechSynthesisVoice[]) => {
      if (settled) return;
      settled = true;
      resolve(voices);
    };
    voicesWaiters.push(done);
    window.setTimeout(() => done(refreshSpeechVoices()), timeoutMs);
  });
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
  'bot-tania',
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
  'bot-assaubayeva',
  'bot-dina-belenkaya',
  'bot-anna-cramling',
  'bot-anna-rudolf',
  'bot-naomi-osaka',
  'bot-maya-moore',
  'bot-pokimane',
  'bot-qtcinderella',
  'bot-neeko',
  'bot-fuslie',
  'bot-tina',
  'bot-clairo',
  'bot-wangari-maathai',
  'bot-florence-nightingale',
  'bot-aunt-passant',
  'bot-cassie-ling',
]);

function hashBotId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getPersonaVoiceStyle(bot: BotProfile): {
  gender: 'female' | 'male' | 'youth' | 'cat';
  rate: number;
  pitch: number;
  preferredLocale: string | null;
  hash: number;
} {
  const id = bot.id;
  const hash = hashBotId(`${id}:${bot.name}`);
  const microRate = ((hash % 9) - 4) * 0.025; // -0.10 to +0.10
  const microPitch = (((hash >> 4) % 9) - 4) * 0.03; // -0.12 to +0.12

  const cc = (bot.countryCode || '').toUpperCase();
  const preferredLocale =
    cc === 'GB' || cc === 'IE' || cc === 'SC'
      ? 'en-GB'
      : cc === 'AU' || cc === 'NZ'
        ? 'en-AU'
        : cc === 'IN' || cc === 'PK' || cc === 'LK' || cc === 'BD'
          ? 'en-IN'
          : cc === 'ZA'
            ? 'en-ZA'
            : cc === 'US' || cc === 'CA'
              ? 'en-US'
              : null;

  if (
    id === 'bot-mittens' ||
    id === 'bot-scaredy-cat' ||
    id === 'bot-catspaw' ||
    id === 'bot-angry-cat'
  ) {
    return {
      gender: 'cat',
      rate: id === 'bot-angry-cat' ? 1.15 : id === 'bot-scaredy-cat' ? 1.08 : 1.03,
      pitch: id === 'bot-angry-cat' ? 1.24 : id === 'bot-scaredy-cat' ? 1.42 : 1.32,
      preferredLocale,
      hash,
    };
  }
  if (id === 'bot-mr-grumpers') {
    return {gender: 'male', rate: 0.9, pitch: 0.8, preferredLocale, hash};
  }
  if (
    FEMALE_BOT_IDS.has(id) ||
    /\b(queen|lady|sister|mother|aunt|woman|girl|female|wgm|wim|joan|mary|anna|dina|tania|sara|judit|maya|rosa|frida|marie|ada|claire|isla|wendy|elani|mulan|humpy|mirabai|esther|ruth|deborah|miriam|khadija|fatima|nzinga|cleopatra|sacagawea|sojourner|harriet|florence|wangari|wilma|murasaki|malala|sor juana|bibisara|hou yifan)\b/i.test(
      bot.name,
    )
  ) {
    const baseRate =
      id === 'bot-botez' || id === 'bot-coach-claire' || id === 'bot-assaubayeva' ? 1.07 : 0.98;
    const basePitch =
      id === 'bot-mother-anna' || id === 'bot-aunt-passant' ? 0.98 : 1.12;
    return {
      gender: 'female',
      rate: Math.max(0.84, Math.min(1.22, baseRate + microRate * 0.6)),
      pitch: Math.max(0.88, Math.min(1.36, basePitch + microPitch * 0.8)),
      preferredLocale,
      hash,
    };
  }
  if (
    id === 'bot-witty-alien' ||
    id === 'bot-coach-witty' ||
    id === 'bot-hikaru' ||
    id === 'bot-gotham' ||
    id === 'bot-coach-levy' ||
    id === 'bot-coach-chessbrah' ||
    id === 'bot-chessbrah' ||
    id === 'bot-ludwig' ||
    id === 'bot-xqc' ||
    id === 'bot-mrbeast' ||
    id === 'bot-mark-rober'
  ) {
    return {
      gender: 'male',
      rate: Math.max(0.95, Math.min(1.24, 1.11 + microRate * 0.5)),
      pitch: Math.max(0.9, Math.min(1.18, 1.02 + microPitch * 0.7)),
      preferredLocale,
      hash,
    };
  }
  if (
    id === 'bot-wayne' ||
    id === 'bot-juan' ||
    id === 'bot-filip' ||
    id === 'bot-sindarov' ||
    id === 'bot-gukesh' ||
    id === 'bot-praggnanandhaa' ||
    id.startsWith('bot-elo-') ||
    id === 'bot-martin' ||
    id === 'bot-mateo'
  ) {
    return {
      gender: 'youth',
      rate: Math.max(0.92, Math.min(1.2, 1.06 + microRate * 0.6)),
      pitch: Math.max(0.98, Math.min(1.26, 1.12 + microPitch * 0.6)),
      preferredLocale,
      hash,
    };
  }
  if (
    id === 'bot-jesus' ||
    id === 'bot-coach-jesus' ||
    id === 'bot-noah' ||
    id === 'bot-nuh' ||
    id === 'bot-buddha' ||
    id === 'bot-thich-nhat-hanh' ||
    id === 'bot-nelson-mandela' ||
    id === 'bot-gandhi'
  ) {
    return {gender: 'male', rate: 0.91, pitch: 0.9, preferredLocale, hash};
  }
  if (
    id === 'bot-elder-joseph' ||
    id === 'bot-sitting-bull' ||
    id === 'bot-chief-seattle' ||
    id === 'bot-black-elk' ||
    id === 'bot-moses' ||
    id === 'bot-archangel-michael' ||
    id === 'bot-pastor-roy' ||
    id === 'bot-coach-pastor' ||
    id === 'bot-turk'
  ) {
    return {
      gender: 'male',
      rate: Math.max(0.8, Math.min(1.0, 0.88 + microRate * 0.4)),
      pitch: Math.max(0.72, Math.min(0.96, 0.82 + microPitch * 0.5)),
      preferredLocale,
      hash,
    };
  }
  return {
    gender: 'male',
    rate: Math.max(0.85, Math.min(1.18, 0.99 + microRate)),
    pitch: Math.max(0.78, Math.min(1.16, 0.96 + microPitch)),
    preferredLocale,
    hash,
  };
}

function selectEnglishVoice(
  voices: SpeechSynthesisVoice[],
  style: ReturnType<typeof getPersonaVoiceStyle>,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const englishVoices = voices.filter((v) => /^en[-_]/i.test(v.lang) || v.lang === 'en');
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  const femaleHints =
    /(samantha|victoria|karen|moira|tessa|fiona|veena|zira|aria|jenny|sonia|libby|susan|hazel|catherine|allison|ava|female|google uk english female|google us english)/i;
  const maleHints =
    /(daniel|alex|fred|oliver|george|arthur|david|mark|guy|ryan|aaron|nathan|tom|lee|rishi|james|male|google uk english male)/i;

  const matchesGender = (v: SpeechSynthesisVoice) =>
    style.gender === 'female' || style.gender === 'cat'
      ? femaleHints.test(v.name)
      : maleHints.test(v.name);

  let candidates = pool.filter(matchesGender);
  if (candidates.length === 0) {
    candidates = pool;
  }

  // Prefer country-matching English accent when available on the device
  if (style.preferredLocale) {
    const localePrefix = style.preferredLocale.toLowerCase();
    const localeMatches = candidates.filter((v) =>
      v.lang.replace('_', '-').toLowerCase().startsWith(localePrefix),
    );
    if (localeMatches.length > 0) {
      return localeMatches[style.hash % localeMatches.length];
    }
  }

  // Distribute deterministically across ALL matching voices so every bot sounds distinct
  return candidates[style.hash % candidates.length] ?? pool[0] ?? null;
}

function speakWithBrowserSpeech(
  spokenText: string,
  bot: BotProfile,
  seq: number,
  volume = 0.9,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const style = getPersonaVoiceStyle(bot);

  pendingSpeechTimer = window.setTimeout(() => {
    pendingSpeechTimer = null;
    if (seq !== playbackSeq) return;
    void (async () => {
      try {
        const voices = await getVoicesReady(350);
        if (seq !== playbackSeq) return;

        // Fix Chromium speechSynthesis stuck in paused state after cancel/tab-switch
        try {
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        } catch {
          // ignore
        }

        const utterance = new SpeechSynthesisUtterance(spokenText);
        const voice = selectEnglishVoice(voices, style);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang || style.preferredLocale || 'en-US';
        utterance.rate = style.rate;
        utterance.pitch = style.pitch;
        utterance.volume = Math.max(0.15, Math.min(1, volume));
        utterance.onend = () => {
          // clean completion
        };
        utterance.onerror = () => {
          // retry once without forcing a specific voice in case OS voice failed
          if (seq !== playbackSeq || !voice) return;
          try {
            const fallbackUtterance = new SpeechSynthesisUtterance(spokenText);
            fallbackUtterance.lang = 'en-US';
            fallbackUtterance.rate = style.rate;
            fallbackUtterance.pitch = style.pitch;
            fallbackUtterance.volume = Math.max(0.15, Math.min(1, volume));
            window.speechSynthesis.speak(fallbackUtterance);
          } catch {
            // ignore
          }
        };

        window.speechSynthesis.speak(utterance);
        // Second resume tick avoids silent queue bugs on Safari & Chrome desktop
        window.setTimeout(() => {
          try {
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
          } catch {
            // ignore
          }
        }, 40);
      } catch {
        // ignore speech synthesis runtime failures
      }
    })();
  }, 60);
}

function playDataUrl(
  dataUrl: string,
  seq: number,
  volume: number,
  onFallback: () => void,
): void {
  if (seq !== playbackSeq) return;
  const audio = new Audio(dataUrl);
  audio.volume = Math.max(0.1, Math.min(1, volume));
  currentAudio = audio;
  audio.onended = () => {
    if (currentAudio === audio) {
      currentAudio = null;
    }
  };
  audio.onerror = () => {
    if (currentAudio === audio) {
      currentAudio = null;
      onFallback();
    }
  };
  void audio.play().catch(() => {
    if (currentAudio === audio) {
      currentAudio = null;
      onFallback();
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
    playDataUrl(cached, seq, volume, () =>
      speakWithBrowserSpeech(spokenText, bot, seq, volume),
    );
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
      playDataUrl(dataUrl, seq, volume, () =>
        speakWithBrowserSpeech(spokenText, bot, seq, volume),
      );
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
