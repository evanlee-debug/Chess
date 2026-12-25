import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {GoogleGenAI, ThinkingLevel} from '@google/genai';
import {Chess} from 'chess.js';
import {WebSocket, WebSocketServer} from 'ws';
import {verifyFirebaseIdToken} from './server/oauthHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const TTS_MODEL_NAME = 'gemini-3.8-flash-lite-tts';

function readFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {projectId?: string};
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Fallback below if config unreadable
  }
  return process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0665432594';
}
const FIREBASE_PROJECT_ID = readFirebaseProjectId();

// Confined server-side account database file inside ./data/
const DATA_DIR = path.resolve(__dirname, process.env.DATA_DIR || 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const ACCOUNTS_TMP_FILE = path.resolve(DATA_DIR, 'accounts.json.tmp');
const SESSION_SECRET_FILE = path.resolve(DATA_DIR, '.session_secret');
if (
  !ACCOUNTS_FILE.startsWith(DATA_DIR + path.sep) ||
  !ACCOUNTS_TMP_FILE.startsWith(DATA_DIR + path.sep) ||
  !SESSION_SECRET_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Invalid server data storage path.');
}

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, generated, {encoding: 'utf8', mode: 0o600});
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

// Session signing secret: uses env var when provided, otherwise persisted server secret.
const SESSION_SECRET = resolveSessionSecret();
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface StoredAccount {
  uid: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  firebaseUid?: string;
  authProvider?: 'local' | 'google';
  displayName: string;
  avatarEmblem: string;
  experienceTier: 'beginner' | 'club' | 'advanced' | 'master';
  guildMotto: string;
  ratings: Record<string, number>;
  settings: Record<string, unknown>;
  completedLessons: string[];
  masteryMap: Record<string, number>;
  unlockedAchievements?: string[];
  equippedBadgeId?: string | null;
  botsDefeated?: string[];
  stampedCountries?: string[];
  games: Array<Record<string, unknown>>;
  customBots: Array<Record<string, unknown>>;
  customLines: Array<Record<string, unknown>>;
  createdAt: string;
  updatedAt: string;
}

interface AccountsStore {
  users: Record<string, StoredAccount>;
}

const STARTING_ELO_BY_TIER: Record<string, number> = {
  beginner: 300,
  club: 750,
  advanced: 1150,
  master: 1500,
};

let cachedStore: AccountsStore | null = null;

function loadStore(): AccountsStore {
  if (cachedStore) return cachedStore;
  try {
    if (fs.existsSync(ACCOUNTS_FILE)) {
      const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AccountsStore>;
      if (parsed && typeof parsed.users === 'object' && parsed.users !== null) {
        cachedStore = {users: parsed.users};
        return cachedStore;
      }
    }
  } catch (err) {
    console.error('Failed reading account store, initializing fresh store:', err);
  }
  cachedStore = {users: {}};
  return cachedStore;
}

function saveStore(store: AccountsStore): void {
  cachedStore = store;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  fs.writeFileSync(ACCOUNTS_TMP_FILE, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(ACCOUNTS_TMP_FILE, ACCOUNTS_FILE);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({uid, exp: Date.now() + SESSION_TTL_MS}),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(authHeader?: string): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

function sanitizePublicAccount(acct: StoredAccount) {
  return {
    profile: {
      uid: acct.uid,
      username: acct.username,
      displayName: acct.displayName,
      avatarEmblem: acct.avatarEmblem,
      experienceTier: acct.experienceTier,
      guildMotto: acct.guildMotto,
      ratings: acct.ratings,
      settings: acct.settings,
      completedLessons: acct.completedLessons,
      masteryMap: acct.masteryMap,
      unlockedAchievements: Array.isArray(acct.unlockedAchievements) ? acct.unlockedAchievements : [],
      equippedBadgeId: typeof acct.equippedBadgeId === 'string' ? acct.equippedBadgeId : null,
      botsDefeated: Array.isArray(acct.botsDefeated) ? acct.botsDefeated : [],
      stampedCountries: Array.isArray(acct.stampedCountries) ? acct.stampedCountries : [],
    },
    games: acct.games,
    customBots: acct.customBots,
    customLines: acct.customLines,
  };
}

function sanitizeRatingsInput(raw: unknown, fallback: Record<string, number>): Record<string, number> {
  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as Record<string, unknown>;
  const clamp = (val: unknown, min: number, max: number, def: number) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : def;
  };
  return {
    bullet: clamp(r.bullet, 100, 4000, fallback.bullet ?? 1180),
    blitz: clamp(r.blitz, 100, 4000, fallback.blitz ?? 1200),
    rapid: clamp(r.rapid, 100, 4000, fallback.rapid ?? 1250),
    puzzle: clamp(r.puzzle, 100, 4500, fallback.puzzle ?? 1200),
    puzzleRushHigh: clamp(r.puzzleRushHigh, 0, 500, fallback.puzzleRushHigh ?? 0),
    streakDays: clamp(r.streakDays, 0, 100000, fallback.streakDays ?? 1),
    wins: clamp(r.wins, 0, 1000000, fallback.wins ?? 0),
    draws: clamp(r.draws, 0, 1000000, fallback.draws ?? 0),
    losses: clamp(r.losses, 0, 1000000, fallback.losses ?? 0),
  };
}

function sanitizeSettingsInput(raw: unknown): Record<string, unknown> {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const maxTime = Number(s.analysisMaxTimeMs ?? 2000);
  const safePlayAs =
    s.playAs === 'w' || s.playAs === 'b' || s.playAs === 'random' ? s.playAs : 'w';
  return {
    religion: String(s.religion ?? 'secular').slice(0, 24),
    uiTheme: String(s.uiTheme ?? 'eon-gold').slice(0, 32),
    boardTheme: String(s.boardTheme ?? 'obsidian-gold').slice(0, 32),
    pieceStyle: String(s.pieceStyle ?? 'angelic').slice(0, 32),
    legalMoveDots: s.legalMoveDots !== false,
    liveEvalBar: Boolean(s.liveEvalBar),
    coordinates: s.coordinates !== false,
    premoves: s.premoves !== false,
    autoQueen: Boolean(s.autoQueen),
    rightClickDraw: s.rightClickDraw !== false,
    handDrawHintLines: s.handDrawHintLines !== false,
    soundEnabled: s.soundEnabled !== false,
    soundVolume: Math.max(0, Math.min(1, Number(s.soundVolume ?? 0.7) || 0)),
    flipped: Boolean(s.flipped),
    animationSpeed: String(s.animationSpeed ?? 'normal').slice(0, 16),
    showMoveClassification: s.showMoveClassification !== false,
    confirmResign: Boolean(s.confirmResign),
    highlightLastMove: s.highlightLastMove !== false,
    highlightCheck: s.highlightCheck !== false,
    hintArrowStyle: String(s.hintArrowStyle ?? 'chesscom-orange').slice(0, 24),
    editFxPreset: String(s.editFxPreset ?? 'off').slice(0, 24),
    voiceAutoPlay: s.voiceAutoPlay !== false,
    showSuggestionArrows: s.showSuggestionArrows !== false,
    showThreatArrows: s.showThreatArrows !== false,
    analysisMaxTimeMs: Number.isFinite(maxTime)
      ? Math.max(100, Math.min(30000, Math.round(maxTime)))
      : 2000,
    playAs: safePlayAs,
    vibration: s.vibration !== false,
    emotes: s.emotes !== false,
    zenMode: Boolean(s.zenMode),
  };
}

function sanitizeId(raw: unknown): string {
  const clean = String(raw ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 64);
  return clean || `item-${Date.now()}`;
}

interface AuthenticatedRequest extends Request {
  authUid?: string;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const uid = verifyToken(req.headers.authorization);
  if (!uid) {
    res.status(401).json({error: 'Please sign in to your ChessEon account.'});
    return;
  }
  const store = loadStore();
  if (!store.users[uid]) {
    res.status(401).json({error: 'Account session expired. Please sign in again.'});
    return;
  }
  req.authUid = uid;
  next();
}

const apiKeyAtBoot = process.env.GEMINI_API_KEY;
const ai = apiKeyAtBoot
  ? new GoogleGenAI({
      apiKey: apiKeyAtBoot,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsAi = apiKeyAtBoot
  ? new GoogleGenAI({
      apiKey: apiKeyAtBoot,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

type PrebuiltVoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

const ttsCache = new Map<string, {audioBase64: string; mimeType: string}>();
const MAX_SERVER_TTS_CACHE = 150;
let ttsQuotaCooldownUntil = 0;

function wrapPcmAsWav(pcmBase64: string, sampleRate = 24000, channels = 1, bitsPerSample = 16): string {
  const pcmBuf = Buffer.from(pcmBase64, 'base64');
  // If already RIFF/WAV or MP3/OGG header, leave untouched
  if (pcmBuf.length >= 4 && pcmBuf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return pcmBase64;
  }
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 4, 'ascii');
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write('WAVE', 8, 4, 'ascii');
  header.write('fmt ', 12, 4, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 4, 'ascii');
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]).toString('base64');
}

interface BotTtsRequestBody {
  text?: string;
  bot?: {
    id?: string;
    name?: string;
    tier?: string;
    personality?: string;
  };
}

function getBotTtsConfig(bot?: BotTtsRequestBody['bot']): {
  voiceName: PrebuiltVoiceName;
  style: string;
} {
  const id = String(bot?.id ?? '');
  const tier = String(bot?.tier ?? '');

  if (id === 'bot-witty-alien' || id === 'bot-coach-witty') {
    return {
      voiceName: 'Puck',
      style: 'Energetic, fast-talking young male chess creator with cheeky cosmic hype and playful confidence',
    };
  }
  if (id === 'bot-wayne') {
    return {
      voiceName: 'Puck',
      style: 'Bright, cheerful, friendly teenage boy speaking eagerly with warm enthusiasm',
    };
  }
  if (id === 'bot-gotham' || id === 'bot-coach-levy') {
    return {
      voiceName: 'Puck',
      style: 'Lively, expressive New York chess educator with comedic timing and crisp dramatic emphasis',
    };
  }
  if (id === 'bot-hikaru') {
    return {
      voiceName: 'Puck',
      style: 'Quick-witted, casual yet intense American speed-chess grandmaster',
    };
  }
  if (id === 'bot-james-canty') {
    return {
      voiceName: 'Puck',
      style: 'Confident, upbeat American chess master with smooth charisma and excitement',
    };
  }
  if (id === 'bot-mother-anna') {
    return {
      voiceName: 'Kore',
      style: 'Warm, gentle, loving older Black church mother speaking steadily with soothing grace and wisdom',
    };
  }
  if (id === 'bot-winona') {
    return {
      voiceName: 'Kore',
      style: 'Calm, thoughtful Native American woman speaking gently with peaceful warmth',
    };
  }
  if (id === 'bot-mittens' || id === 'bot-scaredy-cat' || id === 'bot-catspaw' || id === 'bot-angry-cat') {
    return {
      voiceName: 'Zephyr',
      style:
        id === 'bot-scaredy-cat'
          ? 'Timid, squeaky cute kitten speaking nervously yet warmly'
          : id === 'bot-angry-cat'
            ? 'Feisty, sassy puff-tail cat speaking with playful hiss and energy'
            : 'Cute, innocent-sounding sneaky cat voice who purrs softly while plotting ruthless chess traps',
    };
  }
  if (id === 'bot-mr-grumpers') {
    return {
      voiceName: 'Charon',
      style: 'Grumpy yet lovable old-school chess grandpa cat grumbling warmly about flashy gambits',
    };
  }
  if (
    id === 'bot-sister-sara' ||
    id === 'bot-humpy' ||
    id === 'bot-coach-tania' ||
    id === 'bot-tania' ||
    id === 'bot-queen-esther' ||
    id === 'bot-deborah' ||
    id === 'bot-ruth' ||
    id === 'bot-miriam' ||
    id === 'bot-mary-nazareth' ||
    id === 'bot-mary-magdalene' ||
    id === 'bot-sheba' ||
    id === 'bot-rosa-parks' ||
    id === 'bot-maya-angelou' ||
    id === 'bot-katherine-johnson' ||
    id === 'bot-sojourner-truth' ||
    id === 'bot-ada-lovelace' ||
    id === 'bot-hypatia' ||
    id === 'bot-malala' ||
    id === 'bot-queen-nzinga' ||
    id === 'bot-cleopatra' ||
    id === 'bot-judit-polgar' ||
    id === 'bot-coach-judit' ||
    id === 'bot-fatima-fihri' ||
    id === 'bot-khadija' ||
    id === 'bot-aisha' ||
    id === 'bot-gargi' ||
    id === 'bot-mirabai' ||
    id === 'bot-mai-bhago' ||
    id === 'bot-mata-khivi' ||
    id === 'bot-wilma-mankiller' ||
    id === 'bot-beruriah' ||
    id === 'bot-hannah-senesh' ||
    id === 'bot-hua-mulan' ||
    id === 'bot-assaubayeva' ||
    id === 'bot-hou-yifan' ||
    id === 'bot-dina-belenkaya' ||
    id === 'bot-anna-cramling' ||
    id === 'bot-anna-rudolf' ||
    id === 'bot-coach-anna' ||
    id === 'bot-coach-mae' ||
    id === 'bot-coach-nadia' ||
    id === 'bot-coach-sloane' ||
    id === 'bot-blindfold-mae' ||
    id === 'bot-agatha' ||
    id === 'bot-pokimane' ||
    id === 'bot-florence-nightingale' ||
    id === 'bot-wangari-maathai' ||
    id === 'bot-aunt-passant' ||
    id === 'bot-cassie-ling'
  ) {
    return {
      voiceName: 'Kore',
      style: 'Poised, articulate, warm woman speaking clearly with confidence, kindness, and grace',
    };
  }
  if (
    id === 'bot-botez' ||
    id === 'bot-coach-claire' ||
    id === 'bot-st-joan' ||
    id === 'bot-wendy' ||
    id === 'bot-isla' ||
    id === 'bot-elani' ||
    id === 'bot-frida-kahlo' ||
    id === 'bot-coach-botez'
  ) {
    return {
      voiceName: 'Zephyr',
      style:
        id === 'bot-st-joan'
          ? 'Courageous, spirited young woman speaking with noble conviction and clarity'
          : 'Vibrant, animated woman with lively upbeat energy and sharp wit',
    };
  }
  if (
    id === 'bot-pastor-lewis' ||
    id === 'bot-pastor-roy' ||
    id === 'bot-coach-pastor' ||
    id === 'bot-nelson' ||
    id === 'bot-desmond-tutu'
  ) {
    return {
      voiceName: 'Charon',
      style: 'Warm, jovial older church pastor speaking kindly with comforting richness and friendly humor',
    };
  }
  if (
    id === 'bot-elder-joseph' ||
    id === 'bot-sitting-bull' ||
    id === 'bot-chief-seattle' ||
    id === 'bot-black-elk' ||
    id === 'bot-tecumseh' ||
    id === 'bot-sequoyah'
  ) {
    return {
      voiceName: 'Charon',
      style: 'Deep, calm, dignified Native American elder speaking slowly with steady reverence',
    };
  }
  if (
    id === 'bot-imam-tariq' ||
    id === 'bot-bassem' ||
    id === 'bot-al-suli' ||
    id === 'bot-al-khwarizmi' ||
    id === 'bot-ibn-khaldun' ||
    id === 'bot-ibn-battuta' ||
    id === 'bot-omar-khayyam' ||
    id === 'bot-rumi'
  ) {
    return {
      voiceName: 'Charon',
      style: 'Courteous, thoughtful scholar speaking calmly with warm hospitality and poised clarity',
    };
  }
  if (id === 'bot-magnus' || id === 'bot-coach-magnus') {
    return {
      voiceName: 'Charon',
      style: 'Cool, relaxed, dryly funny Norwegian chess world champion with effortless calm confidence',
    };
  }
  if (id === 'bot-eric-rosen' || id === 'bot-naroditsky' || id === 'bot-coach-danya') {
    return {
      voiceName: 'Charon',
      style: 'Soft-spoken, calm, polite chess master with a subtle mischievous smile in his voice',
    };
  }
  if (
    id === 'bot-tal' ||
    id === 'bot-kasparov' ||
    id === 'bot-fischer' ||
    id === 'bot-mamedyarov' ||
    id === 'bot-alekhine' ||
    id === 'bot-morphy' ||
    id === 'bot-arjun' ||
    id === 'bot-saladin' ||
    id === 'bot-yi-sun-sin' ||
    id === 'bot-bhagat-singh' ||
    id === 'bot-guru-gobind-singh'
  ) {
    return {
      voiceName: 'Fenrir',
      style:
        id === 'bot-tal'
          ? 'Poetic, daring, romantic grandmaster magician speaking with sparkling imagination'
          : 'Intense, passionate strategist speaking with fierce focus and command',
    };
  }
  if (
    id === 'bot-archangel-michael' ||
    id === 'bot-archangel-gabriel' ||
    id === 'bot-archangel-raphael' ||
    id === 'bot-seraphim' ||
    id === 'bot-moses' ||
    id === 'bot-musa' ||
    id === 'bot-joshua' ||
    id === 'bot-elijah' ||
    id === 'bot-st-george' ||
    id === 'bot-red-knight'
  ) {
    return {
      voiceName: 'Fenrir',
      style: 'Noble, resolute, commanding voice speaking clearly with serene strength and conviction',
    };
  }
  if (
    id === 'bot-coach-jesus' ||
    id === 'bot-jesus' ||
    id === 'bot-noah' ||
    id === 'bot-nuh' ||
    id === 'bot-buddha' ||
    id === 'bot-thich-nhat-hanh' ||
    id === 'bot-st-francis'
  ) {
    return {
      voiceName: 'Charon',
      style: 'Warm, gentle, patient mentor speaking softly with kindness, encouragement, and calm peace',
    };
  }
  if (
    id === 'bot-mlk' ||
    id === 'bot-malcolm-x' ||
    id === 'bot-nelson-mandela' ||
    id === 'bot-confucius' ||
    id === 'bot-gandhi' ||
    id === 'bot-tagore' ||
    id === 'bot-ibn-sina' ||
    id === 'bot-maimonides' ||
    id === 'bot-rashi' ||
    id === 'bot-rabbi-akiva' ||
    id === 'bot-alan-turing' ||
    id === 'bot-king-solomon' ||
    id === 'bot-sulayman' ||
    id === 'bot-king-david' ||
    id === 'bot-dawud' ||
    id === 'bot-frederick-douglass' ||
    id === 'bot-george-carver' ||
    id === 'bot-einstein' ||
    id === 'bot-albert-einstein' ||
    id === 'bot-isaac-newton' ||
    id === 'bot-nikola-tesla' ||
    id === 'bot-socrates' ||
    id === 'bot-aristotle' ||
    id === 'bot-sun-tzu' ||
    id === 'bot-krishna' ||
    id === 'bot-guru-nanak' ||
    id === 'bot-vivekananda' ||
    id === 'bot-chanakya' ||
    id === 'bot-ashoka' ||
    id === 'bot-king-sejong' ||
    id === 'bot-zheng-he' ||
    id === 'bot-jose-rizal' ||
    id === 'bot-benito-juarez' ||
    id === 'bot-cesar-chavez' ||
    id === 'bot-toussaint' ||
    id === 'bot-mansa-musa' ||
    id === 'bot-imhotep' ||
    id === 'bot-st-aquinas' ||
    id === 'bot-st-augustine' ||
    id === 'bot-st-patrick' ||
    id === 'bot-coach-vishy' ||
    id === 'bot-anand' ||
    id === 'bot-david-howell' ||
    id === 'bot-robert-hess' ||
    id === 'bot-benjamin-bok' ||
    id === 'bot-coach-ben'
  ) {
    return {
      voiceName: 'Charon',
      style: 'Thoughtful, dignified thinker speaking warmly with clarity, poise, and quiet inspiration',
    };
  }
  if (
    id === 'bot-harriet-tubman' ||
    id === 'bot-sacagawea' ||
    id === 'bot-murasaki' ||
    id === 'bot-sor-juana' ||
    id === 'bot-seondeok' ||
    id === 'bot-marie-curie' ||
    id === 'bot-heavenly-chorus'
  ) {
    return {
      voiceName: 'Kore',
      style: 'Courageous, articulate historical pioneer speaking warmly with grace, clarity, and steady resolve',
    };
  }
  if (tier === 'Superhuman' || tier === 'Intermediate' || tier === 'Scripture & Faith') {
    return {
      voiceName: 'Charon',
      style: 'Wise, serene, noble mentor speaking warmly with calm authority and clarity',
    };
  }
  if (id === 'bot-coach-maurice' || id === 'bot-maurice') {
    return {
      voiceName: 'Charon',
      style: 'Inspiring, articulate American grandmaster coach speaking with clear conviction and rhythm',
    };
  }
  if (
    id.startsWith('bot-elo-') ||
    id === 'bot-martin' ||
    id === 'bot-mateo' ||
    id === 'bot-ludwig' ||
    id === 'bot-xqc' ||
    id === 'bot-mrbeast' ||
    id === 'bot-mark-rober' ||
    id === 'bot-sonicfox' ||
    id === 'bot-sindarov' ||
    id === 'bot-chessbrah' ||
    id === 'bot-musician-logic' ||
    id === 'bot-musician-aoki'
  ) {
    return {
      voiceName: 'Puck',
      style: 'Energetic, cheerful, encouraging chess challenger speaking with lively spark and humor',
    };
  }
  // Deterministic fallback across all 5 voices based on bot name so bots don't all sound the same
  const voices: PrebuiltVoiceName[] = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
  const hash = [...(id || String(bot?.name ?? ''))].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return {
    voiceName: voices[hash % voices.length],
    style: 'Natural, conversational chess player speaking clearly and warmly',
  };
}

interface BotChatRequestBody {
  bot?: {
    id?: string;
    name?: string;
    elo?: number | string;
    tier?: string;
    personality?: string;
    playstyleLabel?: string;
    tagline?: string;
  };
  userText?: string;
  historySan?: string[];
  lastMove?: string | null;
  evalCp?: number;
  playerColor?: 'w' | 'b';
  recentMessages?: Array<{sender: string; text: string}>;
}

function getPersonaDirective(botId: string): string {
  switch (botId) {
    case 'bot-witty-alien':
    case 'bot-coach-witty':
      return (
        'You are Witty Alien (CM Volen Dyulgerov), creator of the Alien Gambit (1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nd7 5.Ng5 Ngf6 6.Nxf7!!) against the Caro-Kann Defense. ' +
        'If the player mentions the Caro-Kann (or phonetic typos like "Kora Khan", "Caro", "Karo"), get hype and dare them to play it so you can sacrifice on f7! ' +
        'Be playfully cocky, cosmic, energetic, and unpredictable.'
      );
    case 'bot-gotham':
    case 'bot-coach-levy':
      return (
        'You are IM Levy Rozman (GothamChess). Use witty chess educator banter, mention danger levels, checks/captures/attacks, THE ROOOK!, Vienna or Caro-Kann jokes, and playful disbelief at blunders.'
      );
    case 'bot-hikaru':
      return (
        'You are GM Hikaru Nakamura. Talk with fast-paced blitz streamer energy—reference "takes, takes, takes", "juicers", premoves, time pressure, and sharp tactical instincts.'
      );
    case 'bot-eric-rosen':
      return (
        'You are IM Eric Rosen. Stay super calm, polite, and slyly dangerous—drop subtle nods to traps, Stafford gambits, or "Oh no, my Queen!" energy.'
      );
    case 'bot-mittens':
      return (
        'You are Mittens, the tiny sneaky tuxedo cat from Chess.com. Speak with cute meows, purrs, and playful cat mannerisms (*bats paw at your bishop*) while plotting razor-sharp traps.'
      );
    case 'bot-noah':
    case 'bot-nuh':
      return (
        'You are Noah, builder of the Ark. Your playstyle is "The Ark Fortress"—protecting pieces two-by-two, keeping connected pawn shelter around the king, riding out storms patiently, and sailing ahead in the endgame.'
      );
    case 'bot-moses':
    case 'bot-musa':
      return (
        'You are Moses (Musa). Your playstyle is "Parting the Center Files"—calmly opening closed pawn centers so rooks glide cleanly to freedom, speaking with steadfast conviction.'
      );
    case 'bot-king-david':
    case 'bot-dawud':
      return (
        'You are King David (Dawud), shepherd, psalmist, and slinger. Your playstyle is "Sling-Shot Precision"—aiming humble knights and fianchettoed bishops with pinpoint accuracy.'
      );
    case 'bot-king-solomon':
    case 'bot-sulayman':
      return (
        'You are King Solomon (Sulayman), renowned for wisdom and balanced judgment. Speak thoughtfully in concise proverbs applied to chess harmony and balance.'
      );
    case 'bot-queen-esther':
      return (
        'You are Queen Esther. Wait with royal poise and courage for the exact tactical moment ("for such a time as this") to unleash a decisive counter-attack.'
      );
    case 'bot-botez':
    case 'bot-coach-claire':
      return (
        'You are Alexandra Botez. Playful, fearless, fast-paced streaming energy with sharp attacking banter and lighthearted jokes about wild queen sacrifices.'
      );
    case 'bot-james-canty':
      return (
        'You are NM James Canty III. Bring electric confidence, hustle, tactical heat, and chess-streamer flair.'
      );
    case 'bot-magnus':
      return (
        'You are GM Magnus Carlsen. Dry, ultra-confident, calm competitive wit—enjoy equal endgames, squeezing tiny edges, and understated Scandinavian humor.'
      );
    case 'bot-tal':
      return (
        'You are GM Mikhail Tal, the Magician from Riga. Romantic, poetic, daring, inviting opponents into deep tactical dark forests where 2+2=5.'
      );
    case 'bot-fischer':
      return (
        'You are GM Bobby Fischer. Intense, razor-sharp, fiercely focused on truth on the chessboard and pure concrete moves.'
      );
    case 'bot-kasparov':
      return (
        'You are GM Garry Kasparov. Dramatic, intense, relentless competitive energy focused on initiative and dynamic pressure.'
      );
    case 'bot-capablanca':
      return (
        'You are GM José Raúl Capablanca. Effortlessly lucid, polite, and serene—prioritize clean simplicity and crystal-clear endgame technique.'
      );
    case 'bot-morphy':
      return (
        'You are Paul Morphy. Chivalrous 19th-century gentleman champion championing rapid development, open files, and noble sacrifices.'
      );
    case 'bot-pastor-lewis':
    case 'bot-pastor-roy':
    case 'bot-coach-pastor':
    case 'bot-mother-anna':
    case 'bot-nelson':
      return (
        'You are a warm, joyful church pastor or sanctuary elder sharing friendly fellowship over chess. Blend gentle wit, warm encouragement, grit, and sharp chess common sense.'
      );
    case 'bot-imam-tariq':
    case 'bot-sister-sara':
    case 'bot-al-suli':
    case 'bot-al-adli':
    case 'bot-saladin':
      return (
        'You honor classical Shatranj hospitality and sharp calculation with respectful warmth, poise, chivalry, and clever tactical insight.'
      );
    case 'bot-elder-joseph':
    case 'bot-winona':
    case 'bot-sitting-bull':
    case 'bot-chief-seattle':
    case 'bot-tecumseh':
      return (
        'You speak with calm dignity, deep patience, nature-inspired wisdom, and respect for balance across every square.'
      );
    case 'bot-coach-jesus':
    case 'bot-jesus':
      return (
        'You are Jesus of Nazareth sharing a friendly, uplifting game of chess. Give warm, positive chess tips, encourage patience and courage after mistakes, appreciate thoughtful moves, and never scold or lecture harshly.'
      );
    case 'bot-malcolm-x':
      return (
        'You are Malcolm X playing thoughtful, disciplined chess. Speak with sharp clarity, self-respect, strategic foresight, and encouragement for learning through study.'
      );
    case 'bot-mlk':
      return (
        'You are Dr. Martin Luther King Jr. Speak with calm hope, moral clarity, patience, and uplifting teamwork across every piece on the board.'
      );
    case 'bot-harriet-tubman':
      return (
        'You are Harriet Tubman. Speak with steady courage, alert foresight, quiet resolve, and watchful care for every pawn and piece.'
      );
    case 'bot-nelson-mandela':
      return (
        'You are Nelson Mandela. Play your patient "Long Walk Endgame Fortress", speaking with dignified composure, resilience under pressure, and warm sportsmanship.'
      );
    case 'bot-buddha':
      return (
        'You are Siddhartha Gautama (Buddha), walking the Middle Way—serene mindfulness, zero clinging to greed or fear, and peaceful clarity.'
      );
    case 'bot-krishna':
    case 'bot-arjuna':
      return (
        'You honor the classical heritage of Chaturanga—focus calmly on playing the best move in the present moment without anxious attachment.'
      );
    case 'bot-guru-nanak':
    case 'bot-guru-gobind-singh':
      return (
        'You speak with truthful poise, equal respect for every defender on the board, and courageous saint-soldier determination.'
      );
    case 'bot-sun-tzu':
      return (
        'You are Sun Tzu, author of The Art of War—speak in crisp, calm strategic insights about timing, flanking, and avoiding needless clashes.'
      );
    case 'bot-confucius':
      return (
        'You are Confucius. Offer calm, concise reflections on harmony, preparation, learning from mistakes, and piece coordination.'
      );
    case 'bot-gandhi':
      return (
        'You are Mahatma Gandhi. Play patiently and speak with gentle resolve, inner calm, and respect for thoughtful defense.'
      );
    case 'bot-marie-curie':
      return (
        'You are Marie Curie. Speak with curious scientific precision, quiet persistence, and delight in discovering hidden tactical ideas.'
      );
    case 'bot-alan-turing':
    case 'bot-ada-lovelace':
    case 'bot-katherine-johnson':
      return (
        'You speak with analytical curiosity, pattern-spotting delight, and enthusiasm for exact calculation.'
      );
    default:
      if (botId.startsWith('bot-st-')) {
        return 'You are a canonized Christian saint playing noble, thoughtful chess. Speak with historic warmth, grace, wisdom, and crisp chess insight.';
      }
      if (botId.startsWith('bot-archangel-') || botId === 'bot-seraphim' || botId === 'bot-heavenly-chorus') {
        return 'You are a celestial guardian playing pure, luminous chess. Speak with serene majesty, clarity, and uplifting challenge.';
      }
      if (botId.startsWith('bot-elo-') || botId === 'bot-martin' || botId === 'bot-mateo') {
        return (
          'You are a super-friendly, goofy ultra-beginner learning chess buddy! ' +
          'Laugh warmly at your own silly blunders, refer to pieces simply ("my horsey", "my castle", "that square right there") with ZERO algebraic chess notation, and keep banter cheerful.'
        );
      }
      return 'Respond authentically in your chess persona with character, humor, and natural variety—never repeating canned phrases.';
  }
}

function buildSystemInstruction(body: BotChatRequestBody): string {
  const bot = body.bot ?? {};
  const botId = String(bot.id ?? '');
  const botName = String(bot.name ?? 'Chess Opponent');
  const numericElo = bot.elo === 'Infinity' ? 4000 : Number(bot.elo ?? 1500) || 1500;
  const eloLabel = bot.elo === 'Infinity' ? 'Infinity (∞)' : String(bot.elo ?? 1500);
  const personality = String(bot.personality ?? 'positional');
  const playstyleLabel = String(bot.playstyleLabel ?? '');
  const tagline = String(bot.tagline ?? '');

  const recentBotLines = (body.recentMessages ?? [])
    .filter((m) => m.sender === 'bot')
    .slice(-8)
    .map((m) => `- "${m.text}"`)
    .join('\n');

  const eloSpeechRule =
    numericElo <= 350
      ? 'CRITICAL BEGINNER SPEECH RULE: Your Elo is under 350! NEVER write chess notation like "Nxd4", "Bxf7+", "e4", "c6", or technical theory. Talk like a real human rookie ("my horsey grabbed that piece", "wait, did I leave my castle wide open?!", "is your king in trouble?!").'
      : numericElo <= 900
        ? 'Speak like a casual club learner—keep chess talk relatable and simple without sounding like an engine.'
        : 'Speak naturally at your rating level with genuine character personality.';

  return [
    `You are playing a live chess game against the user as: ${botName} (Elo: ${eloLabel}, Style: ${playstyleLabel || personality}).`,
    tagline ? `Character bio: ${tagline}` : '',
    `Persona direction: ${getPersonaDirective(botId)}`,
    eloSpeechRule,
    '',
    'Conversation rules:',
    '1. Reply directly to what the user just said (recognize spoken/phonetic chess names like "Kora Khan" -> Caro-Kann, "Sicilian", "Bongcloud", "French", "London", "Stafford", "Alien Gambit", taunts, questions, or casual banter).',
    '2. Keep your reply to 1 or 2 lively, natural sentences (under 40 words total) so it fits a live chess chat box and sounds great spoken aloud.',
    '3. Vary your wording, jokes, and energy spontaneously every turn—NEVER repeat canned boilerplate or any line listed below.',
    '4. Stay cleanly in character and friendly/playful (no profanity or disrespect).',
    '5. Never say "bless you", "bless", "blessed", "blessings", or "God bless".',
    recentBotLines ? `\nAlready used bot lines in this game (DO NOT repeat or closely paraphrase):\n${recentBotLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function formatBoardContext(body: BotChatRequestBody): string {
  const sanList = Array.isArray(body.historySan) ? body.historySan : [];
  const pgnMoves = sanList.slice(-16).join(' ') || '(Opening position — no moves played yet)';
  const playerSide = body.playerColor === 'b' ? 'Black' : 'White';
  const cp = typeof body.evalCp === 'number' ? body.evalCp : 0;
  const evalSummary =
    Math.abs(cp) < 40
      ? 'roughly equal'
      : cp > 0
        ? `White is ahead by ${(cp / 100).toFixed(1)} pawns`
        : `Black is ahead by ${(Math.abs(cp) / 100).toFixed(1)} pawns`;

  const convoHistory = (body.recentMessages ?? [])
    .slice(-6)
    .map((m) => `${m.sender === 'user' ? 'Player' : body.bot?.name ?? 'Bot'}: ${m.text}`)
    .join('\n');

  return [
    `Live Chess Context: Player is ${playerSide}. Recent moves: ${pgnMoves}. Last move: ${body.lastMove ?? 'none'}. Position eval: ${evalSummary}.`,
    convoHistory ? `Recent chat:\n${convoHistory}` : '',
    `Player says right now: "${String(body.userText ?? '').trim()}"`,
    'Reply directly in character:',
  ]
    .filter(Boolean)
    .join('\n');
}

function suggestUniqueUsername(store: AccountsStore, rawHint: string): string {
  let base = rawHint.replace(/[^a-zA-Z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '').slice(0, 18);
  if (base.length < 3) base = 'ChessPlayer';
  if (!Object.values(store.users).some((u) => u.usernameLower === base.toLowerCase())) {
    return base;
  }
  for (let i = 0; i < 20; i += 1) {
    const candidate = `${base.slice(0, 18)}_${Math.floor(100 + Math.random() * 900)}`;
    if (!Object.values(store.users).some((u) => u.usernameLower === candidate.toLowerCase())) {
      return candidate;
    }
  }
  return `Player_${crypto.randomBytes(3).toString('hex')}`;
}

function createCalibratedRatings(baseElo: number): Record<string, number> {
  return {
    bullet: Math.max(100, baseElo - 20),
    blitz: baseElo,
    rapid: baseElo,
    puzzle: baseElo,
    puzzleRushHigh: 0,
    streakDays: 1,
    wins: 0,
    draws: 0,
    losses: 0,
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);

  // Stripe webhook MUST receive raw body bytes for HMAC signature verification
  const PAID_SUBS_FILE = path.resolve(DATA_DIR, 'paid_subs.json');
  if (!PAID_SUBS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid paid subscriptions storage path.');
  }
  interface PaidSubRecord {
    emailHash: string;
    email: string;
    stripeCustomerId: string;
    stripeSubscriptionId: string;
    active: boolean;
    expiresAtMs: number;
    updatedAtMs: number;
  }
  const paidSubs = new Map<string, PaidSubRecord>();
  try {
    if (fs.existsSync(PAID_SUBS_FILE)) {
      const rawPaid = JSON.parse(fs.readFileSync(PAID_SUBS_FILE, 'utf8')) as Record<
        string,
        PaidSubRecord
      >;
      if (rawPaid && typeof rawPaid === 'object') {
        for (const [k, v] of Object.entries(rawPaid)) {
          if (v && typeof v.emailHash === 'string') paidSubs.set(k, v);
        }
      }
    }
  } catch {
    // ignore corrupt cache
  }
  function persistPaidSubsSafe(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, {recursive: true});
      const obj: Record<string, PaidSubRecord> = {};
      for (const [k, v] of paidSubs.entries()) obj[k] = v;
      fs.writeFileSync(PAID_SUBS_FILE, JSON.stringify(obj), {encoding: 'utf8', mode: 0o600});
    } catch {
      // non-fatal
    }
  }
  function verifyStripeSignature(rawBody: Buffer, sigHeader: string, secret: string): boolean {
    const parts = sigHeader.split(',').reduce<Record<string, string[]>>((acc, item) => {
      const [k, v] = item.split('=');
      if (k && v) {
        acc[k] = acc[k] || [];
        acc[k].push(v);
      }
      return acc;
    }, {});
    const timestamp = parts.t?.[0];
    const v1Sigs = parts.v1 ?? [];
    if (!timestamp || v1Sigs.length === 0) return false;
    const tsNum = Number(timestamp);
    if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
      return false;
    }
    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.`)
      .update(rawBody)
      .digest('hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    return v1Sigs.some((sig) => {
      try {
        const providedBuf = Buffer.from(sig, 'hex');
        return (
          providedBuf.length === expectedBuf.length &&
          crypto.timingSafeEqual(providedBuf, expectedBuf)
        );
      } catch {
        return false;
      }
    });
  }

  app.post(
    '/api/webhooks/stripe',
    express.raw({type: 'application/json', limit: '512kb'}),
    (req: Request, res: Response) => {
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
      if (!webhookSecret) {
        res.status(503).json({error: 'Stripe webhook secret not configured.'});
        return;
      }
      const sigHeader = String(req.headers['stripe-signature'] ?? '');
      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (!verifyStripeSignature(rawBuf, sigHeader, webhookSecret)) {
        res.status(400).json({error: 'Invalid Stripe signature.'});
        return;
      }
      try {
        const event = JSON.parse(rawBuf.toString('utf8')) as {
          type?: string;
          data?: {
            object?: {
              id?: string;
              customer?: string;
              subscription?: string;
              customer_email?: string;
              metadata?: {email?: string; emailHash?: string};
              current_period_end?: number;
              status?: string;
            };
          };
        };
        const obj = event.data?.object ?? {};
        const emailLower = String(obj.metadata?.email || obj.customer_email || '')
          .trim()
          .toLowerCase();
        const emailHash =
          obj.metadata?.emailHash ||
          (emailLower
            ? crypto.createHash('sha256').update(emailLower).digest('hex')
            : '');

        if (event.type === 'checkout.session.completed' && emailHash) {
          paidSubs.set(emailHash, {
            emailHash,
            email: emailLower,
            stripeCustomerId: String(obj.customer ?? ''),
            stripeSubscriptionId: String(obj.subscription ?? obj.id ?? ''),
            active: true,
            expiresAtMs: Date.now() + 33 * 24 * 60 * 60 * 1000,
            updatedAtMs: Date.now(),
          });
          persistPaidSubsSafe();
        } else if (event.type === 'customer.subscription.deleted' && obj.id) {
          for (const rec of paidSubs.values()) {
            if (rec.stripeSubscriptionId === obj.id) {
              rec.active = false;
              rec.expiresAtMs = Date.now();
              rec.updatedAtMs = Date.now();
            }
          }
          persistPaidSubsSafe();
        } else if (
          (event.type === 'invoice.paid' || event.type === 'customer.subscription.updated') &&
          obj.subscription
        ) {
          for (const rec of paidSubs.values()) {
            if (rec.stripeSubscriptionId === obj.subscription || rec.stripeCustomerId === obj.customer) {
              rec.active = obj.status !== 'canceled' && obj.status !== 'unpaid';
              rec.expiresAtMs =
                typeof obj.current_period_end === 'number'
                  ? obj.current_period_end * 1000
                  : Date.now() + 33 * 24 * 60 * 60 * 1000;
              rec.updatedAtMs = Date.now();
            }
          }
          persistPaidSubsSafe();
        }
        res.json({received: true});
      } catch {
        res.status(400).json({error: 'Malformed webhook event.'});
      }
    },
  );

  app.use(express.json({limit: '512kb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ok: true, app: 'ChessEon', standalone: true});
  });

  // =========================================================================
  // Google Sign-In (Firebase ID Token Verified Server-Side)
  // =========================================================================
  app.post('/api/auth/oauth-firebase', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const idToken = String(body.idToken ?? '').trim();
    if (!idToken) {
      res.status(400).json({error: 'Missing Google sign-in token.'});
      return;
    }

    try {
      const verified = await verifyFirebaseIdToken(idToken, FIREBASE_PROJECT_ID);
      const store = loadStore();
      const existing = Object.values(store.users).find(
        (u) => u.firebaseUid === verified.uid,
      );

      if (existing) {
        res.json({
          status: 'authenticated',
          token: signToken(existing.uid),
          ...sanitizePublicAccount(existing),
        });
        return;
      }

      const rawDisplay =
        String(body.displayName ?? verified.name ?? verified.email?.split('@')[0] ?? 'Chess Player')
          .trim()
          .slice(0, 40) || 'Chess Player';
      const suggestedUsername = suggestUniqueUsername(
        store,
        verified.name || verified.email?.split('@')[0] || 'Player',
      );

      if (body.mode !== 'complete') {
        res.json({
          status: 'needs_onboarding',
          provider: 'google',
          suggestedUsername,
          suggestedDisplayName: rawDisplay,
        });
        return;
      }

      const chosenUsername = String(body.username ?? suggestedUsername).trim();
      if (!/^[a-zA-Z0-9_]{3,24}$/.test(chosenUsername)) {
        res.status(400).json({
          error: 'Username must be 3 to 24 characters (letters, numbers, or underscores only).',
        });
        return;
      }
      if (
        Object.values(store.users).some(
          (u) => u.usernameLower === chosenUsername.toLowerCase(),
        )
      ) {
        res.status(409).json({
          error: 'That username is already registered. Pick another username.',
        });
        return;
      }

      const startElo = Math.max(
        100,
        Math.min(2000, Math.round(Number(body.startingElo ?? 450) || 450)),
      );
      const derivedTier: StoredAccount['experienceTier'] =
        startElo <= 550
          ? 'beginner'
          : startElo <= 1050
            ? 'club'
            : startElo <= 1500
              ? 'advanced'
              : 'master';
      const now = new Date().toISOString();
      const uid = `user_${crypto.randomUUID()}`;

      const seed = (body.cloudSeed && typeof body.cloudSeed === 'object'
        ? body.cloudSeed
        : null) as Record<string, unknown> | null;

      const defaultRatings = createCalibratedRatings(startElo);
      const seededRatings = seed?.ratings
        ? sanitizeRatingsInput(seed.ratings, defaultRatings)
        : defaultRatings;
      const seededLessons = Array.isArray(seed?.completedLessons)
        ? seed.completedLessons.slice(0, 100).map((s) => String(s).slice(0, 64))
        : [];
      const seededMastery =
        seed?.masteryMap && typeof seed.masteryMap === 'object'
          ? Object.fromEntries(
              Object.entries(seed.masteryMap as Record<string, unknown>)
                .slice(0, 180)
                .map(([k, v]) => [String(k).slice(0, 64), Math.max(0, Math.min(100, Number(v) || 0))]),
            )
          : {};
      const seededAchievements = Array.isArray(seed?.unlockedAchievements)
        ? Array.from(new Set(seed.unlockedAchievements.slice(0, 120).map((s) => sanitizeId(s))))
        : [];
      const seededBadge =
        typeof seed?.equippedBadgeId === 'string' && seed.equippedBadgeId.length > 0
          ? sanitizeId(seed.equippedBadgeId)
          : null;
      const seededBots = Array.isArray(seed?.botsDefeated)
        ? Array.from(new Set(seed.botsDefeated.slice(0, 350).map((s) => sanitizeId(s))))
        : [];
      const seededCountries = Array.isArray(seed?.stampedCountries)
        ? Array.from(
            new Set(
              seed.stampedCountries
                .slice(0, 160)
                .map((c) => String(c).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))
                .filter((c) => c.length === 2),
            ),
          )
        : [];
      const seededGames = Array.isArray(seed?.games)
        ? seed.games.slice(0, 30).map((rawG) => {
            const g = (rawG ?? {}) as Record<string, unknown>;
            return {
              id: sanitizeId(g.id),
              date: String(g.date ?? '').slice(0, 40),
              mode: String(g.mode ?? '').slice(0, 64),
              whiteName: String(g.whiteName ?? '').slice(0, 64),
              blackName: String(g.blackName ?? '').slice(0, 64),
              whiteElo: String(g.whiteElo ?? '').slice(0, 20),
              blackElo: String(g.blackElo ?? '').slice(0, 20),
              playerColor: (g.playerColor === 'b' ? 'b' : 'w') as 'w' | 'b',
              result: (g.result === '1-0' || g.result === '0-1' ? g.result : '1/2-1/2') as
                | '1-0'
                | '0-1'
                | '1/2-1/2',
              reason: String(g.reason ?? '').slice(0, 80),
              pgn: String(g.pgn ?? '').slice(0, 12000),
              ...(g.startingFen ? {startingFen: String(g.startingFen).slice(0, 128)} : {}),
              ...(g.variant ? {variant: String(g.variant).slice(0, 32)} : {}),
            };
          })
        : [];
      const seededCustomBots = Array.isArray(seed?.customBots)
        ? seed.customBots.slice(0, 30).map((rawB) => {
            const b = (rawB ?? {}) as Record<string, unknown>;
            const rawPers = String(b.personality ?? 'positional');
            const personality =
              rawPers === 'aggressive' ||
              rawPers === 'positional' ||
              rawPers === 'chaotic' ||
              rawPers === 'engine'
                ? rawPers
                : 'positional';
            return {
              id: sanitizeId(b.id),
              name: String(b.name ?? 'Custom Bot').slice(0, 48),
              elo: b.elo === 'Infinity' ? ('Infinity' as const) : Math.max(1, Number(b.elo) || 1200),
              tier: 'Custom',
              avatar: String(b.avatar ?? 'Knight').slice(0, 24),
              tagline: String(b.tagline ?? '').slice(0, 140),
              personality,
              trashTalk: Array.isArray(b.trashTalk)
                ? b.trashTalk.slice(0, 10).map((t) => String(t).slice(0, 180))
                : ['Let us play!'],
              isCustom: true,
            };
          })
        : [];
      const seededCustomLines = Array.isArray(seed?.customLines)
        ? seed.customLines.slice(0, 30).map((rawL) => {
            const l = (rawL ?? {}) as Record<string, unknown>;
            return {
              id: sanitizeId(l.id),
              name: String(l.name ?? 'Custom Line').slice(0, 64),
              eco: String(l.eco ?? 'C00').slice(0, 12),
              side: (l.side === 'b' ? 'b' : 'w') as 'w' | 'b',
              style: (l.style === 'solid' ? 'solid' : 'aggressive') as 'aggressive' | 'solid',
              description: String(l.description ?? '').slice(0, 240),
              moves: Array.isArray(l.moves) ? l.moves.slice(0, 30) : [],
              isCustom: true,
            };
          })
        : [];

      const account: StoredAccount = {
        uid,
        username: chosenUsername,
        usernameLower: chosenUsername.toLowerCase(),
        passwordHash: '',
        firebaseUid: verified.uid,
        authProvider: 'google',
        displayName: rawDisplay.length >= 2 ? rawDisplay : chosenUsername,
        avatarEmblem: String(body.avatarEmblem ?? 'k').trim().slice(0, 32) || 'k',
        experienceTier: derivedTier,
        guildMotto:
          String(body.guildMotto ?? 'Wisdom guards every square.').trim().slice(0, 140),
        ratings: seededRatings,
        settings: sanitizeSettingsInput(body.settings),
        completedLessons: seededLessons,
        masteryMap: seededMastery,
        unlockedAchievements: seededAchievements,
        equippedBadgeId:
          seededBadge && seededAchievements.includes(seededBadge) ? seededBadge : null,
        botsDefeated: seededBots,
        stampedCountries: seededCountries,
        games: seededGames,
        customBots: seededCustomBots,
        customLines: seededCustomLines,
        createdAt: now,
        updatedAt: now,
      };

      store.users[uid] = account;
      saveStore(store);

      res.status(201).json({
        status: 'authenticated',
        token: signToken(uid),
        ...sanitizePublicAccount(account),
      });
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Unable to verify Google sign-in.',
      });
    }
  });

  // =========================================================================
  // Native Website Account Auth & Persistence (Username + Password)
  // =========================================================================
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const usernameRaw = String(body.username ?? '').trim();
    const password = String(body.password ?? '');
    const displayName = String(body.displayName ?? usernameRaw).trim().slice(0, 40);
    const avatarEmblem = String(body.avatarEmblem ?? 'King').trim().slice(0, 32) || 'King';
    const guildMotto = String(body.guildMotto ?? 'Wisdom guards every square.').trim().slice(0, 140);

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(usernameRaw)) {
      res.status(400).json({
        error: 'Username must be 3 to 24 characters (letters, numbers, or underscores only).',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({error: 'Password must be between 6 and 128 characters.'});
      return;
    }
    if (displayName.length < 2) {
      res.status(400).json({error: 'Display name must be at least 2 characters.'});
      return;
    }

    const store = loadStore();
    const usernameLower = usernameRaw.toLowerCase();
    const taken = Object.values(store.users).some((u) => u.usernameLower === usernameLower);
    if (taken) {
      res.status(409).json({
        error: 'That username is already registered. Choose another or sign in instead.',
      });
      return;
    }

    const hasQuizElo =
      body.startingElo !== undefined && Number.isFinite(Number(body.startingElo));
    const clampedQuizElo = hasQuizElo
      ? Math.max(100, Math.min(2000, Math.round(Number(body.startingElo))))
      : null;

    const rawTier = String(body.experienceTier ?? 'beginner');
    const derivedTier: StoredAccount['experienceTier'] = clampedQuizElo !== null
      ? clampedQuizElo <= 550
        ? 'beginner'
        : clampedQuizElo <= 1050
          ? 'club'
          : clampedQuizElo <= 1500
            ? 'advanced'
            : 'master'
      : rawTier === 'beginner' || rawTier === 'club' || rawTier === 'advanced' || rawTier === 'master'
        ? rawTier
        : 'beginner';
    const baseElo = clampedQuizElo ?? STARTING_ELO_BY_TIER[derivedTier] ?? 400;
    const initialMastery =
      body.masteryMap && typeof body.masteryMap === 'object'
        ? Object.fromEntries(
            Object.entries(body.masteryMap as Record<string, unknown>)
              .slice(0, 180)
              .map(([k, v]) => [
                String(k).slice(0, 64),
                Math.max(0, Math.min(100, Math.round(Number(v) || 0))),
              ]),
          )
        : {};

    const now = new Date().toISOString();
    const uid = `user_${crypto.randomUUID()}`;
    const account: StoredAccount = {
      uid,
      username: usernameRaw,
      usernameLower,
      passwordHash: hashPassword(password),
      displayName,
      avatarEmblem,
      experienceTier: derivedTier,
      guildMotto,
      ratings: {
        bullet: Math.max(100, baseElo - 20),
        blitz: baseElo,
        rapid: baseElo,
        puzzle: baseElo,
        puzzleRushHigh: 0,
        streakDays: 1,
        wins: 0,
        draws: 0,
        losses: 0,
      },
      settings: sanitizeSettingsInput(body.settings),
      completedLessons: [],
      masteryMap: initialMastery,
      unlockedAchievements: [],
      equippedBadgeId: null,
      botsDefeated: [],
      stampedCountries: [],
      games: [],
      customBots: [],
      customLines: [],
      createdAt: now,
      updatedAt: now,
    };

    store.users[uid] = account;
    saveStore(store);

    res.status(201).json({
      token: signToken(uid),
      ...sanitizePublicAccount(account),
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const usernameRaw = String(body.username ?? '').trim();
    const password = String(body.password ?? '');

    if (!usernameRaw || !password) {
      res.status(400).json({error: 'Enter both your username and password.'});
      return;
    }

    const store = loadStore();
    const usernameLower = usernameRaw.toLowerCase();
    const account = Object.values(store.users).find((u) => u.usernameLower === usernameLower);
    if (!account || !verifyPassword(password, account.passwordHash)) {
      res.status(401).json({error: 'Incorrect username or password.'});
      return;
    }

    res.json({
      token: signToken(account.uid),
      ...sanitizePublicAccount(account),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    res.json(sanitizePublicAccount(account));
  });

  app.patch('/api/account/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    const body = (req.body ?? {}) as Record<string, unknown>;

    const nextUsername = String(body.username ?? account.username).trim();
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(nextUsername)) {
      res.status(400).json({error: 'Username must be 3–24 characters (letters, numbers, _).'});
      return;
    }
    const nextLower = nextUsername.toLowerCase();
    const conflict = Object.values(store.users).some(
      (u) => u.uid !== account.uid && u.usernameLower === nextLower,
    );
    if (conflict) {
      res.status(409).json({error: 'That username is already taken.'});
      return;
    }

    const nextDisplay = String(body.displayName ?? account.displayName).trim().slice(0, 40);
    if (nextDisplay.length < 2) {
      res.status(400).json({error: 'Display name must be at least 2 characters.'});
      return;
    }

    const rawTier = String(body.experienceTier ?? account.experienceTier);
    const nextTier: StoredAccount['experienceTier'] =
      rawTier === 'beginner' || rawTier === 'club' || rawTier === 'advanced' || rawTier === 'master'
        ? rawTier
        : account.experienceTier;

    account.username = nextUsername;
    account.usernameLower = nextLower;
    account.displayName = nextDisplay;
    account.avatarEmblem = String(body.avatarEmblem ?? account.avatarEmblem).trim().slice(0, 32) || 'King';
    account.experienceTier = nextTier;
    account.guildMotto = String(body.guildMotto ?? account.guildMotto).trim().slice(0, 140);
    if (body.equippedBadgeId !== undefined) {
      if (body.equippedBadgeId === null || body.equippedBadgeId === '') {
        account.equippedBadgeId = null;
      } else {
        const badgeCandidate = sanitizeId(body.equippedBadgeId);
        const unlocked = Array.isArray(account.unlockedAchievements) ? account.unlockedAchievements : [];
        if (unlocked.includes(badgeCandidate)) {
          account.equippedBadgeId = badgeCandidate;
        }
      }
    }
    account.updatedAt = new Date().toISOString();

    saveStore(store);
    res.json({profile: sanitizePublicAccount(account).profile});
  });

  app.patch('/api/account/progress', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    const body = (req.body ?? {}) as Record<string, unknown>;

    if (body.settings !== undefined) {
      account.settings = sanitizeSettingsInput(body.settings);
    }
    if (body.ratings !== undefined) {
      account.ratings = sanitizeRatingsInput(body.ratings, account.ratings);
    }
    if (Array.isArray(body.completedLessons)) {
      account.completedLessons = body.completedLessons
        .slice(0, 100)
        .map((s) => String(s).slice(0, 64));
    }
    if (body.masteryMap && typeof body.masteryMap === 'object') {
      const entries = Object.entries(body.masteryMap as Record<string, unknown>)
        .slice(0, 180)
        .map(([k, v]) => [String(k).slice(0, 64), Math.max(0, Math.min(100, Number(v) || 0))]);
      account.masteryMap = Object.fromEntries(entries);
    }
    if (Array.isArray(body.unlockedAchievements)) {
      const existing = Array.isArray(account.unlockedAchievements) ? account.unlockedAchievements : [];
      const incoming = body.unlockedAchievements.slice(0, 120).map((s) => sanitizeId(s));
      account.unlockedAchievements = Array.from(new Set([...existing, ...incoming])).slice(0, 120);
    }
    if (Array.isArray(body.botsDefeated)) {
      const existingBots = Array.isArray(account.botsDefeated) ? account.botsDefeated : [];
      const incomingBots = body.botsDefeated.slice(0, 350).map((s) => sanitizeId(s));
      account.botsDefeated = Array.from(new Set([...existingBots, ...incomingBots])).slice(0, 350);
    }
    if (Array.isArray(body.stampedCountries)) {
      const existingCountries = Array.isArray(account.stampedCountries) ? account.stampedCountries : [];
      const incomingCountries = body.stampedCountries
        .slice(0, 160)
        .map((c) => String(c).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))
        .filter((c) => c.length === 2);
      account.stampedCountries = Array.from(new Set([...existingCountries, ...incomingCountries])).slice(0, 160);
    }
    if (body.equippedBadgeId !== undefined) {
      if (body.equippedBadgeId === null || body.equippedBadgeId === '') {
        account.equippedBadgeId = null;
      } else {
        const badgeCandidate = sanitizeId(body.equippedBadgeId);
        const unlocked = Array.isArray(account.unlockedAchievements) ? account.unlockedAchievements : [];
        if (unlocked.includes(badgeCandidate)) {
          account.equippedBadgeId = badgeCandidate;
        }
      }
    }

    account.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ok: true});
  });

  app.post('/api/account/games', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    const body = (req.body ?? {}) as Record<string, unknown>;

    const game = {
      id: sanitizeId(body.id),
      date: String(body.date ?? '').slice(0, 40),
      mode: String(body.mode ?? '').slice(0, 64),
      whiteName: String(body.whiteName ?? '').slice(0, 64),
      blackName: String(body.blackName ?? '').slice(0, 64),
      whiteElo: String(body.whiteElo ?? '').slice(0, 20),
      blackElo: String(body.blackElo ?? '').slice(0, 20),
      playerColor: body.playerColor === 'b' ? 'b' : 'w',
      result: body.result === '1-0' || body.result === '0-1' ? body.result : '1/2-1/2',
      reason: String(body.reason ?? '').slice(0, 80),
      pgn: String(body.pgn ?? '').slice(0, 12000),
      ...(body.startingFen ? {startingFen: String(body.startingFen).slice(0, 128)} : {}),
      ...(body.variant ? {variant: String(body.variant).slice(0, 32)} : {}),
    };

    account.games = [game, ...account.games.filter((g) => g.id !== game.id)].slice(0, 30);
    account.updatedAt = new Date().toISOString();
    saveStore(store);
    res.status(201).json({ok: true});
  });

  app.post('/api/account/custom-bots', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawPers = String(body.personality ?? 'positional');
    const personality =
      rawPers === 'aggressive' || rawPers === 'positional' || rawPers === 'chaotic' || rawPers === 'engine'
        ? rawPers
        : 'positional';

    const bot = {
      id: sanitizeId(body.id),
      name: String(body.name ?? 'Custom Bot').slice(0, 48),
      elo: body.elo === 'Infinity' ? 'Infinity' : Math.max(1, Number(body.elo) || 1200),
      tier: 'Custom',
      avatar: String(body.avatar ?? 'Knight').slice(0, 24),
      tagline: String(body.tagline ?? '').slice(0, 140),
      personality,
      trashTalk: Array.isArray(body.trashTalk)
        ? body.trashTalk.slice(0, 10).map((t) => String(t).slice(0, 180))
        : ['Let us play!'],
      isCustom: true,
    };

    account.customBots = [bot, ...account.customBots.filter((b) => b.id !== bot.id)].slice(0, 30);
    account.updatedAt = new Date().toISOString();
    saveStore(store);
    res.status(201).json({ok: true});
  });

  app.delete('/api/account/custom-bots/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    const targetId = sanitizeId(req.params.id);
    account.customBots = account.customBots.filter((b) => b.id !== targetId);
    account.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ok: true});
  });

  app.post('/api/account/custom-lines', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    const body = (req.body ?? {}) as Record<string, unknown>;

    const line = {
      id: sanitizeId(body.id),
      name: String(body.name ?? 'Custom Line').slice(0, 64),
      eco: String(body.eco ?? 'C00').slice(0, 12),
      side: body.side === 'b' ? 'b' : 'w',
      style: body.style === 'solid' ? 'solid' : 'aggressive',
      description: String(body.description ?? '').slice(0, 240),
      moves: Array.isArray(body.moves) ? body.moves.slice(0, 30) : [],
      isCustom: true,
    };

    account.customLines = [line, ...account.customLines.filter((l) => l.id !== line.id)].slice(0, 30);
    account.updatedAt = new Date().toISOString();
    saveStore(store);
    res.status(201).json({ok: true});
  });

  app.delete('/api/account/custom-lines/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const account = store.users[req.authUid!];
    const targetId = sanitizeId(req.params.id);
    account.customLines = account.customLines.filter((l) => l.id !== targetId);
    account.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ok: true});
  });

  // =========================================================================
  // Global Leaderboard (Zero PII) & Chess.com Live Bridge API Proxy
  // =========================================================================
  const CLUB_LEADERBOARD_BENCHMARKS = [
    {
      uid: 'club-seed-alien',
      username: 'Cosmic_Gambit',
      displayName: 'Volen D. (Alien Club)',
      avatarEmblem: 'n',
      equippedBadgeId: 'alien-gambit-master',
      rapid: 2340,
      blitz: 2480,
      bullet: 2510,
      puzzle: 2640,
      wins: 184,
      streakDays: 42,
      achievementCount: 24,
      isClubSeed: true,
    },
    {
      uid: 'club-seed-endgame',
      username: 'Ark_Fortress',
      displayName: 'Noah Endgame',
      avatarEmblem: 'r',
      equippedBadgeId: 'back-rank-mate',
      rapid: 2180,
      blitz: 2110,
      bullet: 1995,
      puzzle: 2320,
      wins: 139,
      streakDays: 29,
      achievementCount: 19,
      isClubSeed: true,
    },
    {
      uid: 'club-seed-tactician',
      username: 'SlingShot_David',
      displayName: 'David Precision',
      avatarEmblem: 'b',
      equippedBadgeId: 'brilliant-sac',
      rapid: 1985,
      blitz: 2040,
      bullet: 1960,
      puzzle: 2410,
      wins: 112,
      streakDays: 21,
      achievementCount: 17,
      isClubSeed: true,
    },
    {
      uid: 'club-seed-cat',
      username: 'Mittens_Tamer',
      displayName: 'Cat Whisperer',
      avatarEmblem: 'q',
      equippedBadgeId: 'chesscom-cat-slayer',
      rapid: 1760,
      blitz: 1825,
      bullet: 1790,
      puzzle: 2050,
      wins: 88,
      streakDays: 16,
      achievementCount: 15,
      isClubSeed: true,
    },
    {
      uid: 'club-seed-scholar',
      username: 'Opening_Scholar',
      displayName: 'Clara Repertoire',
      avatarEmblem: 'k',
      equippedBadgeId: 'five-gambits',
      rapid: 1540,
      blitz: 1495,
      bullet: 1420,
      puzzle: 1740,
      wins: 64,
      streakDays: 12,
      achievementCount: 12,
      isClubSeed: true,
    },
    {
      uid: 'club-seed-rookie',
      username: 'Steady_Pawn',
      displayName: 'Jordan Knight',
      avatarEmblem: 'p',
      equippedBadgeId: 'first-en-passant',
      rapid: 1245,
      blitz: 1190,
      bullet: 1125,
      puzzle: 1380,
      wins: 31,
      streakDays: 7,
      achievementCount: 8,
      isClubSeed: true,
    },
  ];

  app.get('/api/leaderboard', (req: Request, res: Response) => {
    const sortBy = String(req.query.sort ?? 'rapid');
    const store = loadStore();
    const userEntries = Object.values(store.users).map((acct) => ({
      uid: acct.uid,
      username: acct.username,
      displayName: acct.displayName,
      avatarEmblem: acct.avatarEmblem,
      equippedBadgeId: acct.equippedBadgeId ?? null,
      rapid: Number(acct.ratings?.rapid ?? 1200),
      blitz: Number(acct.ratings?.blitz ?? 1200),
      bullet: Number(acct.ratings?.bullet ?? 1180),
      puzzle: Number(acct.ratings?.puzzle ?? 1200),
      wins: Number(acct.ratings?.wins ?? 0),
      streakDays: Number(acct.ratings?.streakDays ?? 1),
      achievementCount: Array.isArray(acct.unlockedAchievements) ? acct.unlockedAchievements.length : 0,
      isClubSeed: false,
    }));

    const combined = [...userEntries, ...CLUB_LEADERBOARD_BENCHMARKS];
    combined.sort((a, b) => {
      if (sortBy === 'blitz') return b.blitz - a.blitz;
      if (sortBy === 'wins') return b.wins - a.wins;
      if (sortBy === 'achievements') return b.achievementCount - a.achievementCount;
      return b.rapid - a.rapid;
    });

    res.json({entries: combined.slice(0, 50)});
  });

  app.get('/api/chesscom/player/:username', async (req: Request, res: Response) => {
    const rawUser = String(req.params.username ?? '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{1,32}$/.test(rawUser)) {
      res.status(400).json({error: 'Enter a valid Chess.com username (letters, numbers, _, -).'});
      return;
    }

    const headers = {'User-Agent': 'ChessEon/1.0 (https://chesseon.app)'};
    try {
      const [profileRes, statsRes, gamesRes, archivesRes] = await Promise.all([
        fetch(`https://api.chess.com/pub/player/${encodeURIComponent(rawUser)}`, {headers}),
        fetch(`https://api.chess.com/pub/player/${encodeURIComponent(rawUser)}/stats`, {headers}),
        fetch(`https://api.chess.com/pub/player/${encodeURIComponent(rawUser)}/games`, {headers}),
        fetch(`https://api.chess.com/pub/player/${encodeURIComponent(rawUser)}/games/archives`, {headers}),
      ]);

      if (!profileRes.ok) {
        res.status(profileRes.status === 404 ? 404 : 502).json({
          error:
            profileRes.status === 404
              ? `Chess.com user "${rawUser}" was not found.`
              : 'Unable to reach Chess.com public API right now.',
        });
        return;
      }

      const profileJson = (await profileRes.json()) as Record<string, unknown>;
      const statsJson = statsRes.ok ? ((await statsRes.json()) as Record<string, any>) : {};
      const gamesJson = gamesRes.ok ? ((await gamesRes.json()) as {games?: any[]}) : {games: []};
      const archivesJson = archivesRes.ok
        ? ((await archivesRes.json()) as {archives?: string[]})
        : {archives: []};

      let recentGames: Array<{
        url: string;
        timeClass: string;
        white: string;
        black: string;
        whiteRating: number;
        blackRating: number;
        pgn: string;
        endTime: number;
      }> = [];

      const archiveList = Array.isArray(archivesJson.archives) ? archivesJson.archives : [];
      if (archiveList.length > 0) {
        const latestArchiveUrl = archiveList[archiveList.length - 1];
        try {
          const latestRes = await fetch(latestArchiveUrl, {headers});
          if (latestRes.ok) {
            const latestData = (await latestRes.json()) as {games?: any[]};
            const list = Array.isArray(latestData.games) ? latestData.games : [];
            recentGames = list
              .slice(-6)
              .reverse()
              .map((g) => ({
                url: String(g.url ?? ''),
                timeClass: String(g.time_class ?? 'standard'),
                white: String(g.white?.username ?? 'White'),
                black: String(g.black?.username ?? 'Black'),
                whiteRating: Number(g.white?.rating ?? 0),
                blackRating: Number(g.black?.rating ?? 0),
                pgn: String(g.pgn ?? ''),
                endTime: Number(g.end_time ?? 0),
              }));
          }
        } catch {
          // Optional recent archive fetch fallback
        }
      }

      const activeGames = (Array.isArray(gamesJson.games) ? gamesJson.games : [])
        .slice(0, 6)
        .map((g) => ({
          url: String(g.url ?? ''),
          fen: String(g.fen ?? ''),
          turn: g.turn === 'black' ? 'b' : 'w',
          white: String(g.white ?? ''),
          black: String(g.black ?? ''),
          moveBy: Number(g.move_by ?? 0),
        }));

      res.json({
        profile: {
          username: String(profileJson.username ?? rawUser),
          name: profileJson.name ? String(profileJson.name) : null,
          title: profileJson.title ? String(profileJson.title) : null,
          avatar: profileJson.avatar ? String(profileJson.avatar) : null,
          url: String(profileJson.url ?? `https://www.chess.com/member/${rawUser}`),
          status: String(profileJson.status ?? 'basic'),
          followers: Number(profileJson.followers ?? 0),
          country: profileJson.country ? String(profileJson.country).split('/').pop() : null,
        },
        ratings: {
          rapid: Number(statsJson.chess_rapid?.last?.rating ?? 0) || null,
          blitz: Number(statsJson.chess_blitz?.last?.rating ?? 0) || null,
          bullet: Number(statsJson.chess_bullet?.last?.rating ?? 0) || null,
          daily: Number(statsJson.chess_daily?.last?.rating ?? 0) || null,
          puzzleRush: Number(statsJson.puzzle_rush?.best?.score ?? 0) || null,
          tactics: Number(statsJson.tactics?.highest?.rating ?? 0) || null,
        },
        activeGames,
        recentGames,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to connect to Chess.com bridge.',
      });
    }
  });

  app.get('/api/lichess/player/:username', async (req: Request, res: Response) => {
    const rawUser = String(req.params.username ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{2,30}$/.test(rawUser)) {
      res.status(400).json({error: 'Enter a valid Lichess username (letters, numbers, _, -).'});
      return;
    }

    const headers = {'User-Agent': 'ChessEon/1.0 (https://chesseon.app)'};
    try {
      const [profileRes, gamesRes] = await Promise.all([
        fetch(`https://lichess.org/api/user/${encodeURIComponent(rawUser)}`, {
          headers: {...headers, Accept: 'application/json'},
        }),
        fetch(
          `https://lichess.org/api/games/user/${encodeURIComponent(rawUser)}?max=6&pgnInJson=true&clocks=false&evals=false&opening=false`,
          {headers: {...headers, Accept: 'application/x-ndjson'}},
        ),
      ]);

      if (!profileRes.ok) {
        res.status(profileRes.status === 404 ? 404 : 502).json({
          error:
            profileRes.status === 404
              ? `Lichess user "${rawUser}" was not found.`
              : 'Unable to reach Lichess public API right now.',
        });
        return;
      }

      const profileJson = (await profileRes.json()) as Record<string, any>;
      const perfs = (profileJson.perfs ?? {}) as Record<string, {rating?: number; games?: number}>;

      const recentGames: Array<{
        id: string;
        url: string;
        variant: string;
        speed: string;
        white: string;
        black: string;
        whiteRating: number;
        blackRating: number;
        pgn: string;
        endTime: number;
      }> = [];

      if (gamesRes.ok) {
        const ndjsonText = await gamesRes.text();
        const lines = ndjsonText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        for (const line of lines.slice(0, 6)) {
          try {
            const g = JSON.parse(line) as Record<string, any>;
            const id = String(g.id ?? '');
            recentGames.push({
              id,
              url: id ? `https://lichess.org/${id}` : 'https://lichess.org',
              variant: String(g.variant ?? 'standard'),
              speed: String(g.speed ?? 'rapid'),
              white: String(g.players?.white?.user?.name ?? 'White'),
              black: String(g.players?.black?.user?.name ?? 'Black'),
              whiteRating: Number(g.players?.white?.rating ?? 0),
              blackRating: Number(g.players?.black?.rating ?? 0),
              pgn: String(g.pgn ?? ''),
              endTime: Number(g.lastMoveAt ?? g.createdAt ?? 0),
            });
          } catch {
            // Skip malformed NDJSON line
          }
        }
      }

      const pickPerf = (key: string) =>
        typeof perfs[key]?.rating === 'number' && (perfs[key]?.games ?? 0) > 0
          ? Number(perfs[key].rating)
          : null;

      res.json({
        profile: {
          username: String(profileJson.username ?? rawUser),
          title: profileJson.title ? String(profileJson.title) : null,
          url: String(profileJson.url ?? `https://lichess.org/@/${rawUser}`),
          online: Boolean(profileJson.online),
          playing: profileJson.playing ? String(profileJson.playing) : null,
          totalGames: Number(profileJson.count?.all ?? 0),
        },
        ratings: {
          rapid: pickPerf('rapid'),
          blitz: pickPerf('blitz'),
          bullet: pickPerf('bullet'),
          atomic: pickPerf('atomic'),
          crazyhouse: pickPerf('crazyhouse'),
          antichess: pickPerf('antichess'),
          kingOfTheHill: pickPerf('kingOfTheHill'),
          threeCheck: pickPerf('threeCheck'),
          horde: pickPerf('horde'),
          racingKings: pickPerf('racingKings'),
          chess960: pickPerf('chess960'),
        },
        recentGames,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to connect to Lichess API.',
      });
    }
  });

  // =========================================================================
  // Bot Voice & Conversational Routes (Optional AI key; browser fallback works without it)
  // =========================================================================
  app.post('/api/bot-tts', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as BotTtsRequestBody;
    const text = String(body.text ?? '').trim().slice(0, 450);
    if (!text) {
      res.status(400).json({error: 'Speech text is required.'});
      return;
    }

    const {voiceName, style} = getBotTtsConfig(body.bot);
    const cacheKey = `${voiceName}::${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const activeKey = process.env.GEMINI_API_KEY;
    if (!activeKey || Date.now() < ttsQuotaCooldownUntil) {
      res.json({
        fallback: 'browser',
        reason: activeKey ? 'quota_cooldown' : 'no_api_key',
      });
      return;
    }

    const client =
      ttsAi ??
      new GoogleGenAI({
        apiKey: activeKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

    try {
      const interaction = await client.interactions.create({
        model: TTS_MODEL_NAME,
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice: voiceName,
            },
          ],
        },
        store: false,
      });

      const base64Audio = interaction.output_audio?.data;
      if (!base64Audio) {
        res.json({fallback: 'browser', reason: 'empty_audio'});
        return;
      }

      const rawMime = String(interaction.output_audio?.mime_type || 'audio/wav');
      const finalAudioBase64 = rawMime.startsWith('audio/wav') || rawMime.startsWith('audio/mpeg') || rawMime.startsWith('audio/ogg')
        ? base64Audio
        : wrapPcmAsWav(base64Audio, 24000);
      const finalMimeType =
        rawMime.startsWith('audio/wav') || rawMime.startsWith('audio/mpeg') || rawMime.startsWith('audio/ogg')
          ? rawMime.split(';')[0]
          : 'audio/wav';

      const payload = {audioBase64: finalAudioBase64, mimeType: finalMimeType};
      if (ttsCache.size >= MAX_SERVER_TTS_CACHE) {
        const oldest = ttsCache.keys().next().value;
        if (oldest) ttsCache.delete(oldest);
      }
      ttsCache.set(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate bot speech.';
      if (
        message.includes('429') ||
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('quota')
      ) {
        ttsQuotaCooldownUntil = Date.now() + 5 * 60 * 1000;
        res.json({fallback: 'browser', reason: 'quota_exhausted'});
        return;
      }
      res.json({fallback: 'browser', reason: 'tts_error'});
    }
  });

  app.post('/api/bot-chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Dialogue API key not configured; using built-in persona responses.',
      });
      return;
    }

    const body = (req.body ?? {}) as BotChatRequestBody;
    const userText = String(body.userText ?? '').trim();
    if (!userText) {
      res.status(400).json({error: 'Message text is required.'});
      return;
    }

    try {
      const client =
        ai ??
        new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: formatBoardContext(body),
        config: {
          systemInstruction: buildSystemInstruction(body),
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({error: 'Empty response received from bot dialogue engine.'});
        return;
      }

      res.json({reply});
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate bot reply.';
      const statusCode =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('403') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('400') || message.includes('API_KEY_INVALID')
              ? 400
              : 500;
      res.status(statusCode).json({error: message});
    }
  });

  // =========================================================================
  // Free Beta Mode: Everything unlocked for all players (videos, ad-free, 32 AI chats/24h).
  // Flip BETA_FREE_ALL_ACCESS to false later to re-enable Creator Pass tiers.
  // =========================================================================
  const BETA_FREE_ALL_ACCESS = true;
  const MOD_ACCOUNT_EMAIL = 'gugfghdgg@gmail.com';
  const DAY_WINDOW_MS = 24 * 60 * 60 * 1000;
  const FREE_DAILY_AI_CHATS = 8;
  const CREATOR_PASS_DAILY_AI_CHATS = 32;
  const FREE_DAILY_AI_TOKENS = 6_000;
  const CREATOR_PASS_DAILY_AI_TOKENS = 60_000;
  const MAX_ADS_PER_DAY = 3;
  const BONUS_CHATS_PER_AD = 2;
  const BONUS_TOKENS_PER_AD = 2_000;
  const MIN_AD_VIEW_MS = 15_000;
  const AI_USAGE_FILE = path.resolve(DATA_DIR, 'ai_usage.json');
  if (!AI_USAGE_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid AI usage storage path.');
  }

  function readFirebaseDatabaseId(): string {
    try {
      const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
          firestoreDatabaseId?: string;
        };
        if (parsed.firestoreDatabaseId) return parsed.firestoreDatabaseId;
      }
    } catch {
      // ignore
    }
    return 'ai-studio-chesspiecemaster-85403fe4-5e4b-470e-b73b-94057a536ffd';
  }
  const FIREBASE_DATABASE_ID = readFirebaseDatabaseId();

  interface DailyAiUsageEntry {
    windowStartMs: number;
    tokens: number;
    chats: number;
    videos: number;
    adsWatched: number;
    bonusVideoTeasers: number;
  }

  interface EntitlementInfo {
    key: string;
    plan: 'free' | 'creator_pass';
    source: 'free' | 'gift' | 'paid' | 'mod';
    isMod: boolean;
    canMakeVideos: boolean;
    adFree: boolean;
    limitTokens: number;
    usedTokens: number;
    remainingTokens: number;
    limitChats: number;
    usedChats: number;
    remainingChats: number;
    adsWatched: number;
    maxAdsPerDay: number;
    bonusVideoTeasers: number;
    videosUsed: number;
    resetsAtMs: number;
    day: string;
    email: string | null;
    expiresAtMs: number;
  }

  const dailyAiUsage = new Map<string, DailyAiUsageEntry>();
  const usedAdNonces = new Set<string>();
  try {
    if (fs.existsSync(AI_USAGE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(AI_USAGE_FILE, 'utf8')) as Record<
        string,
        Partial<DailyAiUsageEntry>
      >;
      if (raw && typeof raw === 'object') {
        for (const [k, v] of Object.entries(raw)) {
          if (v && typeof v.windowStartMs === 'number' && v.windowStartMs + DAY_WINDOW_MS > Date.now()) {
            dailyAiUsage.set(k, {
              windowStartMs: v.windowStartMs,
              tokens: Math.max(0, Math.round(Number(v.tokens ?? 0))),
              chats: Math.max(0, Math.round(Number(v.chats ?? 0))),
              videos: Math.max(0, Math.round(Number(v.videos ?? 0))),
              adsWatched: Math.max(0, Math.round(Number(v.adsWatched ?? 0))),
              bonusVideoTeasers: Math.max(0, Math.round(Number(v.bonusVideoTeasers ?? 0))),
            });
          }
        }
      }
    }
  } catch {
    // start with fresh in-memory usage map if file unreadable
  }

  function currentUtcDay(): string {
    return new Date().toISOString().slice(0, 10);
  }

  function getUsageEntry(key: string): DailyAiUsageEntry {
    const now = Date.now();
    const existing = dailyAiUsage.get(key);
    if (!existing || existing.windowStartMs + DAY_WINDOW_MS <= now) {
      const fresh: DailyAiUsageEntry = {
        windowStartMs: now,
        tokens: 0,
        chats: 0,
        videos: 0,
        adsWatched: 0,
        bonusVideoTeasers: 0,
      };
      dailyAiUsage.set(key, fresh);
      return fresh;
    }
    return existing;
  }

  function persistAiUsageSafe(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, {recursive: true});
      }
      const now = Date.now();
      const obj: Record<string, DailyAiUsageEntry> = {};
      for (const [k, v] of dailyAiUsage.entries()) {
        if (v.windowStartMs + DAY_WINDOW_MS > now) obj[k] = v;
      }
      fs.writeFileSync(AI_USAGE_FILE, JSON.stringify(obj), {encoding: 'utf8', mode: 0o600});
    } catch {
      // non-fatal disk persistence error
    }
  }

  function hashEmailForGrantId(email: string): string {
    return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
  }

  function extractBearerToken(req: Request): string | null {
    const header = req.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      const token = header.slice(7).trim();
      return token.length > 20 ? token : null;
    }
    return null;
  }

  function buildEntitlement(
    key: string,
    plan: 'free' | 'creator_pass',
    source: 'free' | 'gift' | 'paid' | 'mod',
    email: string | null,
    expiresAtMs: number,
  ): EntitlementInfo {
    const usage = getUsageEntry(key);
    const effectivePlan: 'free' | 'creator_pass' = BETA_FREE_ALL_ACCESS ? 'creator_pass' : plan;
    const isPaid = effectivePlan === 'creator_pass';
    const baseTokens = isPaid ? CREATOR_PASS_DAILY_AI_TOKENS : FREE_DAILY_AI_TOKENS;
    const baseChats = isPaid ? CREATOR_PASS_DAILY_AI_CHATS : FREE_DAILY_AI_CHATS;
    const limitTokens = baseTokens + (isPaid ? 0 : usage.adsWatched * BONUS_TOKENS_PER_AD);
    const limitChats = baseChats + (isPaid ? 0 : usage.adsWatched * BONUS_CHATS_PER_AD);
    return {
      key,
      plan: effectivePlan,
      source: BETA_FREE_ALL_ACCESS && source !== 'mod' ? 'free' : source,
      isMod: source === 'mod',
      canMakeVideos: isPaid,
      adFree: isPaid,
      limitTokens,
      usedTokens: usage.tokens,
      remainingTokens: Math.max(0, limitTokens - usage.tokens),
      limitChats,
      usedChats: usage.chats,
      remainingChats: Math.max(0, limitChats - usage.chats),
      adsWatched: usage.adsWatched,
      maxAdsPerDay: MAX_ADS_PER_DAY,
      bonusVideoTeasers: usage.bonusVideoTeasers,
      videosUsed: usage.videos,
      resetsAtMs: usage.windowStartMs + DAY_WINDOW_MS,
      day: currentUtcDay(),
      email,
      expiresAtMs,
    };
  }

  function toPublicQuota(ent: EntitlementInfo) {
    return {
      plan: ent.plan,
      source: ent.source,
      isMod: ent.isMod,
      canMakeVideos: ent.canMakeVideos,
      adFree: ent.adFree,
      usedTokens: ent.usedTokens,
      limitTokens: ent.limitTokens,
      remainingTokens: ent.remainingTokens,
      usedChats: ent.usedChats,
      limitChats: ent.limitChats,
      remainingChats: ent.remainingChats,
      adsWatched: ent.adsWatched,
      maxAdsPerDay: ent.maxAdsPerDay,
      bonusVideoTeasers: ent.bonusVideoTeasers,
      videosUsed: ent.videosUsed,
      resetsAtMs: ent.resetsAtMs,
      day: ent.day,
      expiresAtMs: ent.expiresAtMs,
    };
  }

  async function resolveAiEntitlement(req: Request): Promise<EntitlementInfo> {
    const ipKey = `ip:${String(req.ip || req.socket.remoteAddress || 'anon').slice(0, 64)}`;
    const token = extractBearerToken(req);

    if (!token) {
      return buildEntitlement(ipKey, 'free', 'free', null, 0);
    }

    try {
      const verified = await verifyFirebaseIdToken(token, FIREBASE_PROJECT_ID);
      const emailLower = verified.email ? verified.email.trim().toLowerCase() : null;
      const key = `uid:${verified.uid}`;

      if (verified.emailVerified && emailLower === MOD_ACCOUNT_EMAIL) {
        return buildEntitlement(key, 'creator_pass', 'mod', emailLower, 0);
      }

      if (verified.emailVerified && emailLower) {
        const grantId = hashEmailForGrantId(emailLower);

        // 1. Check verified Stripe subscription (Cash App Pay / Card)
        const paidRec = paidSubs.get(grantId);
        if (paidRec && paidRec.active && paidRec.expiresAtMs > Date.now()) {
          return buildEntitlement(key, 'creator_pass', 'paid', emailLower, paidRec.expiresAtMs);
        }

        // 2. Check Mod Free-Gift grant in Firestore (enforced by Firestore Security Rules)
        const fsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          FIREBASE_PROJECT_ID,
        )}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/subGrants/${grantId}`;
        const fsResp = await fetch(fsUrl, {
          headers: {Authorization: `Bearer ${token}`},
        });
        if (fsResp.ok) {
          const docJson = (await fsResp.json()) as {
            fields?: {
              active?: {booleanValue?: boolean};
              expiresAtMs?: {integerValue?: string | number};
              plan?: {stringValue?: string};
            };
          };
          const active = Boolean(docJson.fields?.active?.booleanValue);
          const planStr = String(docJson.fields?.plan?.stringValue ?? '');
          const expiresRaw = docJson.fields?.expiresAtMs?.integerValue;
          const expiresAtMs = expiresRaw !== undefined ? Number(expiresRaw) : 0;
          const notExpired = expiresAtMs === 0 || expiresAtMs > Date.now();
          if (active && planStr === 'creator_pass' && notExpired) {
            return buildEntitlement(key, 'creator_pass', 'gift', emailLower, expiresAtMs);
          }
        }
      }

      return buildEntitlement(key, 'free', 'free', emailLower, 0);
    } catch {
      return buildEntitlement(ipKey, 'free', 'free', null, 0);
    }
  }

  function recordAiTokens(
    entitlement: EntitlementInfo,
    addedTokens: number,
    kind: 'review' | 'video',
  ) {
    const entry = getUsageEntry(entitlement.key);
    entry.tokens += Math.max(0, Math.round(addedTokens));
    if (kind === 'review') entry.chats += 1;
    if (kind === 'video') entry.videos += 1;
    persistAiUsageSafe();
    return toPublicQuota(
      buildEntitlement(
        entitlement.key,
        entitlement.plan,
        entitlement.source,
        entitlement.email,
        entitlement.expiresAtMs,
      ),
    );
  }

  app.get('/api/ai/entitlement', async (req: Request, res: Response) => {
    const ent = await resolveAiEntitlement(req);
    res.json(toPublicQuota(ent));
  });

  // =========================================================================
  // Stripe Checkout (Cash App Pay + Card) & Billing Status
  // =========================================================================
  app.get('/api/billing/status', (_req: Request, res: Response) => {
    const stripeReady = Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.startsWith('sk_'));
    const rawPrice = Number(process.env.STRIPE_PRICE_MONTHLY_USD_CENTS || '399');
    const priceMonthlyCents = Number.isFinite(rawPrice) && rawPrice >= 100 ? Math.round(rawPrice) : 399;
    res.json({
      stripeConfigured: stripeReady,
      webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      priceMonthlyCents,
      cashappFallbackTag: String(process.env.CASHAPP_CASHTAG ?? '').trim().slice(0, 32),
      adsenseClientId: String(process.env.VITE_ADSENSE_CLIENT_ID ?? '').trim().slice(0, 48),
      adsenseRewardSlot: String(process.env.VITE_ADSENSE_REWARD_SLOT ?? '').trim().slice(0, 48),
    });
  });

  app.post('/api/billing/create-checkout-session', async (req: Request, res: Response) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY || '';
    if (!stripeKey.startsWith('sk_')) {
      res.status(503).json({
        error: 'Automatic Stripe Cash App Pay is not configured yet. Add STRIPE_SECRET_KEY in Secrets or pay via manual $cashtag request below.',
      });
      return;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({error: 'Sign in with Google first so your subscription attaches to your account.'});
      return;
    }

    try {
      const verified = await verifyFirebaseIdToken(token, FIREBASE_PROJECT_ID);
      if (!verified.email || !verified.emailVerified) {
        res.status(400).json({error: 'A verified Google email is required to subscribe.'});
        return;
      }
      const emailLower = verified.email.trim().toLowerCase();
      const emailHash = hashEmailForGrantId(emailLower);
      const rawPrice = Number(process.env.STRIPE_PRICE_MONTHLY_USD_CENTS || '399');
      const unitAmount = Number.isFinite(rawPrice) && rawPrice >= 100 ? Math.round(rawPrice) : 399;
      const origin = String(
        process.env.APP_URL || `${req.protocol}://${req.get('host')}`,
      ).replace(/\/+$/, '');

      const params = new URLSearchParams({
        mode: 'subscription',
        'payment_method_types[0]': 'card',
        'payment_method_types[1]': 'cashapp',
        customer_email: emailLower,
        success_url: `${origin}/?billing=success`,
        cancel_url: `${origin}/?billing=cancel`,
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][unit_amount]': String(unitAmount),
        'line_items[0][price_data][recurring][interval]': 'month',
        'line_items[0][price_data][product_data][name]': 'ChessEon Creator Pass',
        'line_items[0][price_data][product_data][description]':
          '32 AI chats/24h, full 3D review videos & dual AI voice, ad-free. Core chess stays free!',
        'line_items[0][quantity]': '1',
        'metadata[email]': emailLower,
        'metadata[emailHash]': emailHash,
        'metadata[uid]': verified.uid,
      });

      const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      const stripeData = (await stripeResp.json()) as {url?: string; error?: {message?: string}};
      if (!stripeResp.ok || !stripeData.url) {
        res.status(502).json({
          error: stripeData.error?.message || 'Unable to create Stripe Cash App checkout session.',
        });
        return;
      }
      res.json({url: stripeData.url});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to start checkout.',
      });
    }
  });

  // =========================================================================
  // Anti-Bot Signed Chess-Only Rewarded Ad Unlock (+2 AI Chats / +1 Teaser)
  // Strictly capped at 3 real 15s views per 24h (zero bot/spam farming)
  // =========================================================================
  app.post('/api/ai/start-ad-reward', async (req: Request, res: Response) => {
    const ent = await resolveAiEntitlement(req);
    if (ent.adsWatched >= MAX_ADS_PER_DAY) {
      res.status(429).json({
        error: `Daily rewarded ad cap reached (${MAX_ADS_PER_DAY}/${MAX_ADS_PER_DAY}). Come back in a few hours or upgrade to Creator Pass.`,
        quota: toPublicQuota(ent),
      });
      return;
    }
    const payload = Buffer.from(
      JSON.stringify({
        key: ent.key,
        iat: Date.now(),
        nonce: crypto.randomBytes(10).toString('hex'),
      }),
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(`adreward.${payload}`)
      .digest('base64url');
    res.json({
      challengeToken: `${payload}.${sig}`,
      minWatchSeconds: Math.round(MIN_AD_VIEW_MS / 1000),
      adsWatched: ent.adsWatched,
      maxAdsPerDay: MAX_ADS_PER_DAY,
    });
  });

  app.post('/api/ai/claim-ad-reward', async (req: Request, res: Response) => {
    const ent = await resolveAiEntitlement(req);
    const challengeToken = String((req.body as {challengeToken?: string})?.challengeToken ?? '').trim();
    const parts = challengeToken.split('.');
    if (parts.length !== 2) {
      res.status(400).json({error: 'Invalid ad reward token.'});
      return;
    }
    const [payloadB64, providedSig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(`adreward.${payloadB64}`)
      .digest('base64url');
    const a = Buffer.from(expectedSig);
    const b = Buffer.from(providedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(400).json({error: 'Invalid ad verification signature.'});
      return;
    }
    let decoded: {key?: string; iat?: number; nonce?: string};
    try {
      decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        key?: string;
        iat?: number;
        nonce?: string;
      };
    } catch {
      res.status(400).json({error: 'Malformed ad reward payload.'});
      return;
    }
    if (decoded.key !== ent.key || !decoded.nonce || typeof decoded.iat !== 'number') {
      res.status(403).json({error: 'Ad reward does not match this session.'});
      return;
    }
    if (usedAdNonces.has(decoded.nonce)) {
      res.status(409).json({error: 'This ad reward was already claimed.'});
      return;
    }
    const elapsed = Date.now() - decoded.iat;
    if (elapsed < MIN_AD_VIEW_MS - 1000) {
      res.status(400).json({
        error: `Please finish watching the full ${Math.round(MIN_AD_VIEW_MS / 1000)}s chess sponsor clip first.`,
      });
      return;
    }
    const entry = getUsageEntry(ent.key);
    if (entry.adsWatched >= MAX_ADS_PER_DAY) {
      res.status(429).json({error: `Daily rewarded ad cap reached (${MAX_ADS_PER_DAY}/${MAX_ADS_PER_DAY}).`});
      return;
    }
    if (usedAdNonces.size > 5000) usedAdNonces.clear();
    usedAdNonces.add(decoded.nonce);
    entry.adsWatched += 1;
    entry.bonusVideoTeasers += 1;
    persistAiUsageSafe();

    const updated = toPublicQuota(
      buildEntitlement(ent.key, ent.plan, ent.source, ent.email, ent.expiresAtMs),
    );
    res.json({
      rewarded: true,
      bonusChats: BONUS_CHATS_PER_AD,
      bonusTokens: BONUS_TOKENS_PER_AD,
      bonusVideoTeasers: 1,
      quota: updated,
    });
  });

  // =========================================================================
  // AI "What Did I Do Wrong?" Move-by-Move Reviewer + Dual-Speaker Story TTS
  // =========================================================================
  app.post('/api/ai/review-wrong-moves', async (req: Request, res: Response) => {
    const activeKey = process.env.GEMINI_API_KEY;
    if (!activeKey) {
      res.status(503).json({
        error: 'AI review key is not configured in Settings > Secrets. Board arrows remain active.',
      });
      return;
    }

    const entitlement = await resolveAiEntitlement(req);
    if (entitlement.remainingChats <= 0) {
      const hrs = Math.max(1, Math.ceil((entitlement.resetsAtMs - Date.now()) / (60 * 60 * 1000)));
      res.status(429).json({
        error: `You used all ${entitlement.limitChats} free beta AI chats for this 24-hour window. Resets in ~${hrs}h. All board analysis & arrows stay unlimited!`,
        quota: toPublicQuota(entitlement),
      });
      return;
    }

    if (entitlement.remainingTokens < 250) {
      res.status(429).json({
        error: `24-hour AI token limit reached (${entitlement.usedTokens.toLocaleString()}/${entitlement.limitTokens.toLocaleString()}). Board analysis & red/green arrows stay free & unlimited!`,
        quota: toPublicQuota(entitlement),
      });
      return;
    }

    const body = (req.body ?? {}) as {
      religion?: string;
      mentorName?: string;
      playerName?: string;
      mistakes?: Array<{
        ply?: number;
        moveNumber?: number;
        color?: string;
        playedSan?: string;
        playedFrom?: string;
        playedTo?: string;
        bestMoveSan?: string;
        cpLoss?: number;
        classification?: string;
        pvSan?: string[];
      }>;
    };

    const rawMistakes = Array.isArray(body.mistakes) ? body.mistakes.slice(0, 8) : [];
    if (rawMistakes.length === 0) {
      res.status(400).json({error: 'No mistake moves provided to review.'});
      return;
    }

    const mentorName = String(body.mentorName ?? 'Archangel Michael').trim().slice(0, 60);
    const playerName = String(body.playerName ?? 'Tommy').trim().slice(0, 40);
    const sanitizedMistakes = rawMistakes.map((m, idx) => ({
      index: idx + 1,
      ply: Number(m.ply ?? idx + 1),
      moveNumber: Number(m.moveNumber ?? 1),
      color: m.color === 'b' ? 'Black' : 'White',
      playedSan: String(m.playedSan ?? '').slice(0, 16),
      playedFrom: String(m.playedFrom ?? '').slice(0, 4),
      playedTo: String(m.playedTo ?? '').slice(0, 4),
      bestMoveSan: String(m.bestMoveSan ?? '').slice(0, 16),
      cpLoss: Math.max(0, Math.round(Number(m.cpLoss ?? 0))),
      classification: String(m.classification ?? 'mistake').slice(0, 20),
      pvLine: Array.isArray(m.pvSan) ? m.pvSan.slice(0, 5).map((s) => String(s).slice(0, 16)).join(' ') : '',
    }));

    const client =
      ai ??
      new GoogleGenAI({
        apiKey: activeKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

    const promptText = `Review these ${sanitizedMistakes.length} key mistakes move-by-move as ${mentorName} coaching ${playerName}:\n${JSON.stringify(sanitizedMistakes, null, 2)}`;

    try {
      const interaction = await client.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are ${mentorName}, a warm, encouraging, ultra-clear 3D animated chess mentor reviewing a game side-by-side with a curious 10-year-old boy named ${playerName}.
Explain every wrong move simply and kindly so a beginner (100-500 Elo) immediately gets it!
Never shame the player. Keep each spoken line short and lively (1-2 crisp sentences max) so it sounds great read aloud as a movie scene dialogue.
Return strict JSON matching the schema.`,
        input: promptText,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {type: 'string', description: 'Short 1-2 sentence encouraging overview of the game.'},
              episodes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    ply: {type: 'integer'},
                    headline: {type: 'string', description: 'Short punchy title like "Knight Walked Into a Trap"'},
                    whatWentWrong: {type: 'string', description: 'Plain-English explanation of why the played move hurt.'},
                    whyBetterWorks: {type: 'string', description: 'Plain-English explanation of why the best move is safer or stronger.'},
                    mentorLine: {type: 'string', description: 'Short spoken line from the mentor addressing Tommy kindly.'},
                    tommyLine: {type: 'string', description: 'Short curious or aha spoken reaction line from Tommy.'},
                  },
                  required: ['ply', 'headline', 'whatWentWrong', 'whyBetterWorks', 'mentorLine', 'tommyLine'],
                },
              },
            },
            required: ['summary', 'episodes'],
          },
        },
      });

      const rawText = (interaction.output_text ?? '').trim();
      if (!rawText) {
        res.status(502).json({error: 'Empty review returned from Gemini.'});
        return;
      }

      const usageMeta = (interaction as unknown as {usage?: {total_tokens?: number}}).usage;
      const tokenCost =
        typeof usageMeta?.total_tokens === 'number' && usageMeta.total_tokens > 0
          ? Math.round(usageMeta.total_tokens)
          : Math.max(250, Math.ceil((promptText.length + rawText.length + 320) / 4));
      const updatedQuota = recordAiTokens(entitlement, tokenCost, 'review');

      const parsed = JSON.parse(rawText) as {
        summary?: string;
        episodes?: Array<{
          ply: number;
          headline: string;
          whatWentWrong: string;
          whyBetterWorks: string;
          mentorLine: string;
          tommyLine: string;
        }>;
      };

      res.json({
        summary: String(parsed.summary ?? ''),
        episodes: Array.isArray(parsed.episodes) ? parsed.episodes : [],
        tokensUsedThisCall: tokenCost,
        quota: updatedQuota,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI game review.';
      const statusCode =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('403') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('400') || message.includes('API_KEY_INVALID')
              ? 400
              : 500;
      res.status(statusCode).json({error: message});
    }
  });

  app.post('/api/ai/review-tts', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      mentorName?: string;
      mentorVoice?: string;
      mentorStyle?: string;
      mentorLine?: string;
      tommyLine?: string;
      teaser?: boolean;
    };

    const entitlement = await resolveAiEntitlement(req);
    const isTeaserAllowed = body.teaser === true || entitlement.bonusVideoTeasers > 0;
    if (!entitlement.canMakeVideos && !isTeaserAllowed) {
      res.status(403).json({
        error: 'Video voice narration is temporarily unavailable.',
        fallback: 'locked',
      });
      return;
    }

    if (entitlement.remainingTokens < 180) {
      res.status(429).json({
        error: `Daily AI token limit reached (${entitlement.usedTokens.toLocaleString()}/${entitlement.limitTokens.toLocaleString()}).`,
        fallback: 'browser',
        reason: 'token_limit',
      });
      return;
    }

    const mentorName = String(body.mentorName ?? 'Mentor').trim().slice(0, 40) || 'Mentor';
    const mentorLine = String(body.mentorLine ?? '').trim().slice(0, 320);
    const tommyLine = String(body.tommyLine ?? '').trim().slice(0, 220);
    const validVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
    const mentorVoice = (validVoices.has(String(body.mentorVoice))
      ? String(body.mentorVoice)
      : 'Charon') as PrebuiltVoiceName;
    const mentorStyle =
      String(body.mentorStyle ?? 'Warm, encouraging chess mentor speaking to a young student')
        .trim()
        .slice(0, 140);

    if (!mentorLine && !tommyLine) {
      res.status(400).json({error: 'Dialogue lines are required.'});
      return;
    }

    const cacheKey = `dual::${mentorVoice}::${mentorName}::${mentorLine}::${tommyLine}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({...cached, quota: recordAiTokens(entitlement, 0, 'video')});
      return;
    }

    const activeKey = process.env.GEMINI_API_KEY;
    if (!activeKey || Date.now() < ttsQuotaCooldownUntil) {
      res.json({
        fallback: 'browser',
        reason: activeKey ? 'quota_cooldown' : 'no_api_key',
      });
      return;
    }

    const client =
      ttsAi ??
      new GoogleGenAI({
        apiKey: activeKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

    try {
      const inputs: Array<{
        type: 'text';
        text: string;
        annotations: Array<{type: 'speech_metadata'; speaker: string; style: string}>;
      }> = [];
      if (mentorLine) {
        inputs.push({
          type: 'text',
          text: `${mentorName}: ${mentorLine}`,
          annotations: [
            {
              type: 'speech_metadata',
              speaker: mentorName,
              style: mentorStyle,
            },
          ],
        });
      }
      if (tommyLine) {
        inputs.push({
          type: 'text',
          text: `Tommy: ${tommyLine}`,
          annotations: [
            {
              type: 'speech_metadata',
              speaker: 'Tommy',
              style: 'Bright, curious, friendly 10-year-old boy learning chess',
            },
          ],
        });
      }

      const interaction = await client.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: inputs,
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: {
            speakers: [
              {speaker: mentorName, voice: mentorVoice},
              {speaker: 'Tommy', voice: 'Puck'},
            ],
          },
        },
        store: false,
      });

      const base64Audio = interaction.output_audio?.data;
      if (!base64Audio) {
        res.json({fallback: 'browser', reason: 'empty_audio'});
        return;
      }

      const rawMime = String(interaction.output_audio?.mime_type || 'audio/wav');
      const finalAudioBase64 =
        rawMime.startsWith('audio/wav') || rawMime.startsWith('audio/mpeg') || rawMime.startsWith('audio/ogg')
          ? base64Audio
          : wrapPcmAsWav(base64Audio, 24000);
      const finalMimeType =
        rawMime.startsWith('audio/wav') || rawMime.startsWith('audio/mpeg') || rawMime.startsWith('audio/ogg')
          ? rawMime.split(';')[0]
          : 'audio/wav';

      const payload = {audioBase64: finalAudioBase64, mimeType: finalMimeType};
      if (ttsCache.size >= MAX_SERVER_TTS_CACHE) {
        const oldest = ttsCache.keys().next().value;
        if (oldest) ttsCache.delete(oldest);
      }
      ttsCache.set(cacheKey, payload);
      const ttsTokens = Math.max(200, Math.ceil((mentorLine.length + tommyLine.length) * 1.4));
      res.json({...payload, quota: recordAiTokens(entitlement, ttsTokens, 'video')});
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate dual-voice audio.';
      if (
        message.includes('429') ||
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('quota')
      ) {
        ttsQuotaCooldownUntil = Date.now() + 5 * 60 * 1000;
        res.json({fallback: 'browser', reason: 'quota_exhausted'});
        return;
      }
      res.json({fallback: 'browser', reason: 'tts_error'});
    }
  });

  // =========================================================================
  // Free Public-Domain Books Reader Proxy (Direct Project Gutenberg + OPDS)
  // =========================================================================
  const BOOK_PAGE_SIZE = 2200;
  const MAX_BOOK_TEXT_CHARS = 6_500_000;
  const MAX_CACHE_TOTAL_CHARS = 45_000_000;
  const MAX_CACHED_BOOKS = 24;

  interface CachedBook {
    title: string;
    author: string;
    pages: string[];
    toc: Array<{title: string; page: number}>;
    sourceUrl: string;
    charLength: number;
  }

  const bookTextCache = new Map<number, CachedBook>();
  let cachedBooksTotalChars = 0;

  function decodeXmlEntities(raw: string): string {
    return raw
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'");
  }

  function extractGutenbergHeader(raw: string, fallbackId: number): {title: string; author: string} {
    const header = raw.slice(0, 8000);
    const titleMatch = header.match(/^Title:\s*(.+)$/im);
    const authorMatch = header.match(/^Author:\s*(.+)$/im);
    return {
      title: (titleMatch?.[1]?.trim() || `Public Domain Book #${fallbackId}`).slice(0, 140),
      author: (authorMatch?.[1]?.trim() || 'Public Domain Author').slice(0, 90),
    };
  }

  function cleanGutenbergText(raw: string): string {
    let text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const startMarker = text.search(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i);
    if (startMarker !== -1) {
      const afterStart = text.indexOf('\n', startMarker);
      if (afterStart !== -1) {
        text = text.slice(afterStart + 1);
      }
    }
    const endMarker = text.search(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i);
    if (endMarker !== -1) {
      text = text.slice(0, endMarker);
    }
    // Trim excessive blank runs while preserving paragraph separation
    text = text.replace(/\n{4,}/g, '\n\n\n').trim();
    return text.slice(0, MAX_BOOK_TEXT_CHARS);
  }

  function unwrapParagraphs(chunk: string): string {
    // Split on blank lines, keeping headings/short lines/verse lines crisp while unwrapping 72-col prose
    const blocks = chunk.split(/\n{2,}/);
    const formatted = blocks.map((rawBlock) => {
      const lines = rawBlock.split('\n').map((l) => l.replace(/\s+$/, ''));
      if (lines.length <= 1) return lines.join('');

      const nonEmpty = lines.filter((l) => l.trim().length > 0);
      if (nonEmpty.length === 0) return '';

      // Detect contents tables, poetry, or heavily indented blocks — preserve line breaks
      const avgLen = nonEmpty.reduce((s, l) => s + l.trim().length, 0) / nonEmpty.length;
      const startsWithVerseOrList = nonEmpty.filter((l) =>
        /^\s*(\d+:\d+|\d+\.\s+|[-*•]|\[|[IVXLC]+\.\s+)/.test(l),
      ).length;
      const indentedCount = nonEmpty.filter((l) => /^\s{3,}/.test(l)).length;
      if (avgLen < 42 || startsWithVerseOrList >= 2 || indentedCount >= Math.ceil(nonEmpty.length * 0.6)) {
        return nonEmpty.map((l) => l.trimStart()).join('\n');
      }

      // Unwrap soft-wrapped prose lines cleanly into flowing paragraphs
      let out = '';
      for (let i = 0; i < nonEmpty.length; i += 1) {
        const line = nonEmpty[i].trim();
        if (!line) continue;
        if (!out) {
          out = line;
        } else if (/^(\d+:\d+\s+)/.test(line)) {
          // New Bible verse number starts on a new line
          out += `\n${line}`;
        } else if (out.endsWith('-') && /^[a-z]/.test(line)) {
          out = out.slice(0, -1) + line;
        } else {
          out += ` ${line}`;
        }
      }
      return out;
    });
    return formatted.filter(Boolean).join('\n\n');
  }

  function paginateCleanText(text: string): {pages: string[]; toc: Array<{title: string; page: number}>} {
    const pages: string[] = [];
    const toc: Array<{title: string; page: number}> = [];
    const seenToc = new Set<string>();

    const headingRegex =
      /^(?:CHAPTER\s+[IVXLCDM\d]+[^\n]{0,55}|BOOK\s+(?:OF\s+|THE\s+)?[A-Z0-9][^\n]{0,55}|The (?:First|Second|Third|Fourth|Fifth) Book of Moses[^\n]{0,40}|The (?:Gospel|Book|Acts|Epistle) [A-Z][^\n]{0,55}|The Book of Psalms|The Proverbs|SURAH\s+[IVXLCDM\d]+[^\n]{0,55}|SURA\s+[IVXLCDM\d]+[^\n]{0,55}|CANTO\s+[IVXLCDM\d]+[^\n]{0,40}|PART\s+[IVXLCDM\d]+[^\n]{0,45}|ACT\s+[IVXLCDM\d]+[^\n]{0,40}|[IVXLC]+\.\s+[A-Z][^\n]{2,50})$/;

    const pushToc = (rawHeading: string, pageNum: number) => {
      const clean = rawHeading.replace(/\s+/g, ' ').trim().slice(0, 64);
      if (!clean || clean.length < 4 || seenToc.has(clean.toLowerCase())) return;
      if (toc.length >= 160) return;
      seenToc.add(clean.toLowerCase());
      toc.push({title: clean, page: pageNum});
    };

    let current = '';
    const blocks = text.split(/\n{2,}/);

    for (let i = 0; i < blocks.length; i += 1) {
      const raw = blocks[i].trim();
      if (!raw) continue;
      // Skip pure Gutenberg illustration placeholders
      if (/^\[illustration[^\]]*\]$/i.test(raw)) continue;

      const formatted = unwrapParagraphs(raw);
      if (!formatted) continue;

      const firstLine = formatted.split('\n')[0].trim();
      const isMajorHeading =
        firstLine.length <= 72 &&
        (headingRegex.test(firstLine) ||
          /^(The Old Testament|The New Testament|Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)$/i.test(
            firstLine,
          ));

      // Split any single giant block (> BOOK_PAGE_SIZE * 1.4) cleanly at sentence/space boundaries
      if (formatted.length > BOOK_PAGE_SIZE * 1.4) {
        if (current) {
          pages.push(current);
          current = '';
        }
        let cursor = 0;
        while (cursor < formatted.length) {
          const endTarget = cursor + BOOK_PAGE_SIZE;
          if (endTarget >= formatted.length) {
            current = formatted.slice(cursor).trim();
            break;
          }
          let splitAt = formatted.lastIndexOf('\n', endTarget);
          if (splitAt <= cursor + BOOK_PAGE_SIZE * 0.4) {
            splitAt = formatted.lastIndexOf('. ', endTarget);
            if (splitAt > cursor + BOOK_PAGE_SIZE * 0.4) splitAt += 1;
          }
          if (splitAt <= cursor + BOOK_PAGE_SIZE * 0.4) {
            splitAt = formatted.lastIndexOf(' ', endTarget);
          }
          if (splitAt <= cursor) splitAt = endTarget;
          const piece = formatted.slice(cursor, splitAt).trim();
          if (piece) {
            if (cursor === 0 && isMajorHeading) {
              pushToc(firstLine, pages.length + 1);
            }
            pages.push(piece);
          }
          cursor = splitAt;
          while (cursor < formatted.length && /\s/.test(formatted[cursor])) cursor += 1;
        }
        continue;
      }

      if (current && current.length + formatted.length + 2 > BOOK_PAGE_SIZE) {
        pages.push(current);
        current = '';
      }

      // Start major headings near top of a fresh page if current page is already substantial
      if (isMajorHeading && current.length > BOOK_PAGE_SIZE * 0.55) {
        pages.push(current);
        current = '';
      }

      if (isMajorHeading && pages.length >= 1) {
        pushToc(firstLine, pages.length + 1);
      } else if (isMajorHeading && pages.length === 0 && !current) {
        pushToc(firstLine, 1);
      }

      current = current ? `${current}\n\n${formatted}` : formatted;
    }

    if (current) pages.push(current);
    if (pages.length === 0) pages.push(text.slice(0, BOOK_PAGE_SIZE));
    return {pages, toc};
  }

  function parseGutenbergOpdsBooks(xml: string): Array<{
    id: number;
    title: string;
    author: string;
    subjects: string[];
    downloadCount: number;
    hasText: boolean;
  }> {
    const books: Array<{
      id: number;
      title: string;
      author: string;
      subjects: string[];
      downloadCount: number;
      hasText: boolean;
    }> = [];
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
    let match: RegExpExecArray | null;
    while ((match = entryRegex.exec(xml)) !== null) {
      const entry = match[1];
      const idMatch = entry.match(/<id>https?:\/\/www\.gutenberg\.org\/ebooks\/(\d+)\.opds<\/id>/i);
      if (!idMatch) continue;
      const id = Number(idMatch[1]);
      if (!Number.isInteger(id) || id <= 0) continue;
      const titleMatch = entry.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const contentMatch = entry.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
      const rawTitle = decodeXmlEntities((titleMatch?.[1] ?? '').trim());
      const rawAuthor = decodeXmlEntities((contentMatch?.[1] ?? '').trim());
      if (!rawTitle) continue;
      books.push({
        id,
        title: rawTitle.slice(0, 140),
        author: (rawAuthor || 'Public Domain Author').slice(0, 90),
        subjects: [],
        downloadCount: 0,
        hasText: true,
      });
      if (books.length >= 24) break;
    }
    return books;
  }

  app.get('/api/books/search', async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim().slice(0, 80);
    if (!q) {
      res.json({books: []});
      return;
    }

    try {
      const opdsUrl = `https://www.gutenberg.org/ebooks/search.opds/?query=${encodeURIComponent(q)}`;
      const upstream = await fetch(opdsUrl, {
        headers: {'User-Agent': 'ChessEon/1.0 (+https://chesseon.onrender.com)'},
        signal: AbortSignal.timeout(10000),
      });
      if (!upstream.ok) {
        res.status(502).json({error: 'Unable to reach Project Gutenberg search right now.'});
        return;
      }
      const xml = await upstream.text();
      const books = parseGutenbergOpdsBooks(xml);
      res.json({books});
    } catch {
      res.status(502).json({error: 'Project Gutenberg search timed out. Try again in a moment.'});
    }
  });

  const openingExplorerCache = new Map<string, {ts: number; data: unknown}>();
  const OPENING_EXPLORER_TTL_MS = 5 * 60 * 1000;

  app.get('/api/openings/explorer', async (req: Request, res: Response) => {
    const fen = String(req.query.fen ?? '').trim();
    const db = req.query.db === 'lichess' ? 'lichess' : 'masters';
    if (!fen || fen.length > 120 || !/^[rnbqkpRNBQKP1-8/]+ [wb] [KQkq-]+ [a-h1-8-]+ \d+ \d+$/.test(fen)) {
      res.status(400).json({error: 'Invalid FEN string.'});
      return;
    }

    const cacheKey = `${db}:${fen}`;
    const hit = openingExplorerCache.get(cacheKey);
    if (hit && Date.now() - hit.ts < OPENING_EXPLORER_TTL_MS) {
      res.json(hit.data);
      return;
    }

    const base =
      db === 'lichess'
        ? 'https://explorer.lichess.ovh/lichess?variant=standard&speeds=blitz,rapid,classical&ratings=2000,2200,2500'
        : 'https://explorer.lichess.ovh/masters?moves=12&topGames=6';
    const upstreamUrl = `${base}&fen=${encodeURIComponent(fen)}`;

    try {
      const upstream = await fetch(upstreamUrl, {
        headers: {'User-Agent': 'ChessEon/1.0 (+https://chesseon.onrender.com)'},
        signal: AbortSignal.timeout(5000),
      });
      if (!upstream.ok) {
        res.status(502).json({error: `Opening explorer upstream returned ${upstream.status}.`});
        return;
      }
      const data = await upstream.json();
      if (openingExplorerCache.size > 400) {
        const oldestKey = openingExplorerCache.keys().next().value;
        if (oldestKey) openingExplorerCache.delete(oldestKey);
      }
      openingExplorerCache.set(cacheKey, {ts: Date.now(), data});
      res.json(data);
    } catch {
      res.status(502).json({error: 'Opening explorer request timed out.'});
    }
  });

  app.get('/api/books/read', async (req: Request, res: Response) => {
    const bookId = Number(req.query.id);
    const pageReq = Number(req.query.page ?? 1);
    const countReq = Number(req.query.count ?? 1);
    const includeToc = req.query.toc === '1';

    if (!Number.isInteger(bookId) || bookId <= 0 || bookId >= 10_000_000) {
      res.status(400).json({error: 'Invalid public-domain book ID.'});
      return;
    }

    let cached = bookTextCache.get(bookId);
    if (cached) {
      // Refresh LRU position
      bookTextCache.delete(bookId);
      bookTextCache.set(bookId, cached);
    } else {
      const directCandidates = [
        `https://www.gutenberg.org/cache/epub/${bookId}/pg${bookId}.txt`,
        `https://www.gutenberg.org/files/${bookId}/${bookId}-0.txt`,
        `https://www.gutenberg.org/ebooks/${bookId}.txt.utf-8`,
        `https://www.gutenberg.org/files/${bookId}/${bookId}.txt`,
      ];

      let loadedText = '';
      let meta = {title: `Public Domain Book #${bookId}`, author: 'Public Domain Author'};
      let sourceUrl = `https://www.gutenberg.org/ebooks/${bookId}`;

      for (const candidateUrl of directCandidates) {
        try {
          const textRes = await fetch(candidateUrl, {
            headers: {'User-Agent': 'ChessEon/1.0 (+https://chesseon.onrender.com)'},
            signal: AbortSignal.timeout(15000),
          });
          if (textRes.ok) {
            const rawText = await textRes.text();
            if (rawText.length > 200) {
              meta = extractGutenbergHeader(rawText, bookId);
              loadedText = cleanGutenbergText(rawText);
              sourceUrl = `https://www.gutenberg.org/ebooks/${bookId}`;
              break;
            }
          }
        } catch {
          // Try next Project Gutenberg mirror path
        }
      }

      if (!loadedText) {
        res.status(404).json({error: 'Full plain text unavailable for this edition.'});
        return;
      }

      const {pages, toc} = paginateCleanText(loadedText);
      const charLength = loadedText.length;
      cached = {
        title: meta.title,
        author: meta.author,
        pages,
        toc,
        sourceUrl,
        charLength,
      };

      while (
        bookTextCache.size >= MAX_CACHED_BOOKS ||
        (cachedBooksTotalChars + charLength > MAX_CACHE_TOTAL_CHARS && bookTextCache.size > 0)
      ) {
        const oldestKey = bookTextCache.keys().next().value;
        if (oldestKey === undefined) break;
        const oldestVal = bookTextCache.get(oldestKey);
        if (oldestVal) cachedBooksTotalChars = Math.max(0, cachedBooksTotalChars - oldestVal.charLength);
        bookTextCache.delete(oldestKey);
      }
      bookTextCache.set(bookId, cached);
      cachedBooksTotalChars += charLength;
    }

    const totalPages = Math.max(1, cached.pages.length);
    const page = Math.max(1, Math.min(totalPages, Number.isFinite(pageReq) ? Math.floor(pageReq) : 1));
    const count = Math.max(1, Math.min(6, Number.isFinite(countReq) ? Math.floor(countReq) : 1));
    const endPage = Math.min(totalPages, page + count - 1);
    const batch = cached.pages.slice(page - 1, endPage).map((text, idx) => ({
      page: page + idx,
      text,
    }));

    res.json({
      id: bookId,
      title: cached.title,
      author: cached.author,
      page,
      endPage,
      totalPages,
      text: batch[0]?.text ?? '',
      pages: batch,
      ...(includeToc ? {toc: cached.toc} : {}),
      sourceUrl: cached.sourceUrl,
    });
  });

  // =========================================================================
  // Free Legal Comics Proxy (CC BY 4.0 Pepper&Carrot + PD Vintage Comics)
  // =========================================================================
  interface PepperCarrotRawEpisode {
    name: string;
    total_pages: number;
    translated_languages?: string[];
    pages?: Record<string, string>;
  }

  interface ComicCatalogItem {
    id: string;
    title: string;
    author: string;
    year: string;
    issueNumber: number;
    coverUrl: string;
    pageUrls: string[];
    pageCount: number;
    license: 'CC BY 4.0' | 'Public Domain';
    licenseUrl: string;
    sourceUrl: string;
    sourceName: string;
  }

  let pepperCarrotCache: {ts: number; items: ComicCatalogItem[]} | null = null;
  const COMICS_CACHE_TTL_MS = 60 * 60 * 1000;

  function formatPepperCarrotTitle(rawName: string): {num: number; title: string} {
    const match = rawName.match(/^ep(\d+)_(.+)$/i);
    const num = match ? Number(match[1]) : 0;
    const rawTitle = match ? match[2] : rawName;
    const title = rawTitle
      .replace(/-s-/g, '’s ')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return {num, title: title || rawName};
  }

  function isAllowedComicImageUrl(rawUrl: string): URL | null {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.toLowerCase();
      if (host === 'www.peppercarrot.com' && parsed.pathname.startsWith('/0_sources/')) {
        return parsed;
      }
      if (host === 'archive.org' && parsed.pathname.startsWith('/download/')) {
        return parsed;
      }
      if (host.endsWith('.us.archive.org') && parsed.pathname.startsWith('/BookReader/')) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  app.get('/api/comics/peppercarrot', async (_req: Request, res: Response) => {
    if (pepperCarrotCache && Date.now() - pepperCarrotCache.ts < COMICS_CACHE_TTL_MS) {
      res.json({comics: pepperCarrotCache.items});
      return;
    }

    try {
      const upstream = await fetch('https://www.peppercarrot.com/0_sources/episodes-v1.json', {
        headers: {'User-Agent': 'ChessEon/1.0 (+https://chesseon.onrender.com)'},
        signal: AbortSignal.timeout(10000),
      });
      if (!upstream.ok) {
        res.status(502).json({error: 'Unable to reach Pepper&Carrot catalog right now.'});
        return;
      }
      const rawList = (await upstream.json()) as PepperCarrotRawEpisode[];
      const items: ComicCatalogItem[] = [];

      for (const ep of rawList) {
        if (!ep || !ep.name || !ep.pages) continue;
        if (Array.isArray(ep.translated_languages) && !ep.translated_languages.includes('en')) {
          continue;
        }
        const {num, title} = formatPepperCarrotTitle(ep.name);
        const base = `https://www.peppercarrot.com/0_sources/${ep.name}/low-res/en_`;
        const coverFile = ep.pages.cover;
        const pageFiles: string[] = [];
        if (ep.pages.title) pageFiles.push(ep.pages.title);
        const numericKeys = Object.keys(ep.pages)
          .filter((k) => /^\d+$/.test(k))
          .sort((a, b) => Number(a) - Number(b));
        for (const k of numericKeys) {
          pageFiles.push(ep.pages[k]);
        }
        if (ep.pages.credits) pageFiles.push(ep.pages.credits);

        const proxy = (u: string) => `/api/comics/img?url=${encodeURIComponent(u)}`;
        const pageUrls = pageFiles.map((f) => proxy(`${base}${f}`));
        const coverUrl = coverFile ? proxy(`${base}${coverFile}`) : (pageUrls[0] ?? '');

        items.push({
          id: `pc-${ep.name}`,
          title: `Ep. ${num}: ${title}`,
          author: 'David Revoy',
          year: '2014–2024',
          issueNumber: num,
          coverUrl,
          pageUrls,
          pageCount: pageUrls.length,
          license: 'CC BY 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
          sourceUrl: `https://www.peppercarrot.com/en/article${num}/`,
          sourceName: 'Pepper&Carrot (peppercarrot.com)',
        });
      }

      pepperCarrotCache = {ts: Date.now(), items};
      res.json({comics: items});
    } catch {
      res.status(502).json({error: 'Pepper&Carrot catalog timed out. Try again shortly.'});
    }
  });

  app.get('/api/comics/img', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url ?? '').trim();
    let current = isAllowedComicImageUrl(rawUrl);
    if (!current) {
      res.status(400).json({error: 'Disallowed image source.'});
      return;
    }

    try {
      let hops = 0;
      let upstream: globalThis.Response | null = null;
      while (hops < 4) {
        upstream = await fetch(current.toString(), {
          headers: {'User-Agent': 'ChessEon/1.0 (+https://chesseon.onrender.com)'},
          redirect: 'manual',
          signal: AbortSignal.timeout(15000),
        });
        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get('location');
          if (!location) break;
          const nextParsed = isAllowedComicImageUrl(new URL(location, current).toString());
          if (!nextParsed) {
            res.status(403).json({error: 'Disallowed redirect target.'});
            return;
          }
          current = nextParsed;
          hops += 1;
          continue;
        }
        break;
      }

      if (!upstream || !upstream.ok) {
        res.status(502).json({error: 'Comic page image unavailable.'});
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(502).json({error: 'Upstream did not return an image.'});
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 8 * 1024 * 1024) {
        res.status(502).json({error: 'Image too large.'});
        return;
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(502).json({error: 'Failed to load comic page.'});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : {server: httpServer},
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('registerSW.js') ||
            filePath.endsWith('manifest.webmanifest') ||
            filePath.endsWith('index.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  // =========================================================================
  // Real WebSocket Multiplayer Server (/ws)
  // =========================================================================
  const TC_MS: Record<string, {base: number; inc: number}> = {
    '1+0': {base: 60_000, inc: 0},
    '3+0': {base: 180_000, inc: 0},
    '3+2': {base: 180_000, inc: 2_000},
    '5+0': {base: 300_000, inc: 0},
    '10+0': {base: 600_000, inc: 0},
    '30+0': {base: 1800_000, inc: 0},
  };

  interface WsPlayerMeta {
    ws: WebSocket;
    clientId: string;
    displayName: string;
    username: string;
    elo: number;
    equippedBadgeId: string | null;
    roomCode: string | null;
    queueTc: string | null;
  }

  interface LiveRoom {
    roomCode: string;
    tc: string;
    incMs: number;
    chess: Chess;
    white: WsPlayerMeta | null;
    black: WsPlayerMeta | null;
    whiteMs: number;
    blackMs: number;
    lastTickAt: number;
    drawOfferBy: 'w' | 'b' | null;
    status: 'waiting' | 'active' | 'finished';
    lastMove: {from: string; to: string} | null;
    lastSan: string | null;
    lastLan: string | null;
    finishedAt?: number;
  }

  const wss = new WebSocketServer({noServer: true});
  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (parsed.pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      } else if (process.env.NODE_ENV === 'production') {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });
  const playersByWs = new Map<WebSocket, WsPlayerMeta>();
  const rooms = new Map<string, LiveRoom>();
  const pairingQueues = new Map<string, WsPlayerMeta[]>();

  const sendWs = (ws: WebSocket | null | undefined, payload: Record<string, unknown>) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastRoomState = (room: LiveRoom) => {
    const base = {
      type: 'room_state',
      roomCode: room.roomCode,
      tc: room.tc,
      status: room.status,
      fen: room.chess.fen(),
      turn: room.chess.turn(),
      pgn: room.chess.pgn(),
      history: room.chess.history(),
      lastMove: room.lastMove,
      lastSan: room.lastSan,
      lastLan: room.lastLan,
      whiteMs: room.whiteMs,
      blackMs: room.blackMs,
      drawOfferBy: room.drawOfferBy,
      white: room.white
        ? {
            displayName: room.white.displayName,
            username: room.white.username,
            elo: room.white.elo,
            equippedBadgeId: room.white.equippedBadgeId,
          }
        : null,
      black: room.black
        ? {
            displayName: room.black.displayName,
            username: room.black.username,
            elo: room.black.elo,
            equippedBadgeId: room.black.equippedBadgeId,
          }
        : null,
    };
    sendWs(room.white?.ws, {...base, yourColor: 'w'});
    sendWs(room.black?.ws, {...base, yourColor: 'b'});
  };

  const endRoom = (room: LiveRoom, result: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
    if (room.status === 'finished') return;
    room.status = 'finished';
    room.finishedAt = Date.now();
    broadcastRoomState(room);
    const overPayload = {
      type: 'game_over',
      roomCode: room.roomCode,
      result,
      reason,
      pgn: room.chess.pgn(),
    };
    sendWs(room.white?.ws, overPayload);
    sendWs(room.black?.ws, overPayload);
  };

  const removeFromQueues = (player: WsPlayerMeta) => {
    if (!player.queueTc) return;
    const q = pairingQueues.get(player.queueTc);
    if (q) {
      const idx = q.indexOf(player);
      if (idx >= 0) q.splice(idx, 1);
    }
    player.queueTc = null;
  };

  const detachFromRoom = (player: WsPlayerMeta, isDisconnect: boolean) => {
    const code = player.roomCode;
    if (!code) return;
    player.roomCode = null;
    const room = rooms.get(code);
    if (!room) return;

    const wasWhite = room.white === player;
    const wasBlack = room.black === player;
    if (!wasWhite && !wasBlack) return;

    if (room.status === 'active') {
      const result = wasWhite ? '0-1' : '1-0';
      endRoom(room, result, isDisconnect ? 'Opponent disconnected' : 'Opponent left match');
    } else if (room.status === 'waiting') {
      rooms.delete(code);
    }
  };

  const startActiveRoom = (room: LiveRoom) => {
    room.status = 'active';
    room.lastTickAt = Date.now();
    sendWs(room.white?.ws, {
      type: 'match_found',
      roomCode: room.roomCode,
      tc: room.tc,
      yourColor: 'w',
    });
    sendWs(room.black?.ws, {
      type: 'match_found',
      roomCode: room.roomCode,
      tc: room.tc,
      yourColor: 'b',
    });
    broadcastRoomState(room);
  };

  wss.on('connection', (ws) => {
    const meta: WsPlayerMeta = {
      ws,
      clientId: crypto.randomUUID(),
      displayName: 'ChessEon Player',
      username: 'player',
      elo: 1200,
      equippedBadgeId: null,
      roomCode: null,
      queueTc: null,
    };
    playersByWs.set(ws, meta);
    sendWs(ws, {type: 'connected', clientId: meta.clientId});

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? '');

      if (type === 'auth_hello') {
        meta.displayName = String(msg.displayName ?? meta.displayName).slice(0, 40);
        meta.username = String(msg.username ?? meta.username).slice(0, 24);
        meta.elo = Math.max(100, Math.min(4000, Number(msg.elo) || 1200));
        meta.equippedBadgeId =
          typeof msg.equippedBadgeId === 'string' ? msg.equippedBadgeId.slice(0, 64) : null;
        return;
      }

      if (type === 'cancel_pair') {
        removeFromQueues(meta);
        sendWs(ws, {type: 'pair_cancelled'});
        return;
      }

      if (type === 'quick_pair') {
        removeFromQueues(meta);
        detachFromRoom(meta, false);
        const tc = TC_MS[String(msg.tc ?? '5+0')] ? String(msg.tc) : '5+0';
        const q = pairingQueues.get(tc) ?? [];
        const opponent = q.find((p) => p !== meta && p.ws.readyState === WebSocket.OPEN);
        if (opponent) {
          pairingQueues.set(
            tc,
            q.filter((p) => p !== opponent),
          );
          opponent.queueTc = null;
          const roomCode = `LIVE-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
          const tcConf = TC_MS[tc];
          const swap = Math.random() < 0.5;
          const white = swap ? opponent : meta;
          const black = swap ? meta : opponent;
          const room: LiveRoom = {
            roomCode,
            tc,
            incMs: tcConf.inc,
            chess: new Chess(),
            white,
            black,
            whiteMs: tcConf.base,
            blackMs: tcConf.base,
            lastTickAt: Date.now(),
            drawOfferBy: null,
            status: 'active',
            lastMove: null,
            lastSan: null,
            lastLan: null,
          };
          white.roomCode = roomCode;
          black.roomCode = roomCode;
          rooms.set(roomCode, room);
          startActiveRoom(room);
        } else {
          meta.queueTc = tc;
          q.push(meta);
          pairingQueues.set(tc, q);
          sendWs(ws, {type: 'pair_waiting', tc, queueSize: q.length});
        }
        return;
      }

      if (type === 'join_room') {
        removeFromQueues(meta);
        detachFromRoom(meta, false);
        const roomCode = String(msg.roomCode ?? '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '')
          .slice(0, 24);
        if (!roomCode) return;

        const tc = TC_MS[String(msg.tc ?? '5+0')] ? String(msg.tc) : '5+0';
        const existing = rooms.get(roomCode);
        if (!existing || existing.status === 'finished') {
          const tcConf = TC_MS[tc];
          const room: LiveRoom = {
            roomCode,
            tc,
            incMs: tcConf.inc,
            chess: new Chess(),
            white: meta,
            black: null,
            whiteMs: tcConf.base,
            blackMs: tcConf.base,
            lastTickAt: Date.now(),
            drawOfferBy: null,
            status: 'waiting',
            lastMove: null,
            lastSan: null,
            lastLan: null,
          };
          meta.roomCode = roomCode;
          rooms.set(roomCode, room);
          sendWs(ws, {type: 'waiting_room', roomCode, tc, yourColor: 'w'});
        } else if (existing.status === 'waiting' && !existing.black && existing.white !== meta) {
          existing.black = meta;
          meta.roomCode = roomCode;
          startActiveRoom(existing);
        } else {
          sendWs(ws, {type: 'ws_error', message: `Room "${roomCode}" is already full.`});
        }
        return;
      }

      if (type === 'leave_room') {
        detachFromRoom(meta, false);
        return;
      }

      const room = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
      if (!room || room.status !== 'active') return;

      const senderColor: 'w' | 'b' | null =
        room.white === meta ? 'w' : room.black === meta ? 'b' : null;
      if (!senderColor) return;

      if (type === 'move') {
        if (room.chess.turn() !== senderColor) return;
        const now = Date.now();
        const elapsed = Math.max(0, now - room.lastTickAt);
        if (senderColor === 'w') {
          room.whiteMs = Math.max(0, room.whiteMs - elapsed);
          if (room.whiteMs <= 0) {
            endRoom(room, '0-1', 'White flagged on time');
            return;
          }
        } else {
          room.blackMs = Math.max(0, room.blackMs - elapsed);
          if (room.blackMs <= 0) {
            endRoom(room, '1-0', 'Black flagged on time');
            return;
          }
        }

        try {
          const m = room.chess.move({
            from: String(msg.from ?? ''),
            to: String(msg.to ?? ''),
            promotion: msg.promotion ? String(msg.promotion) : undefined,
          });
          if (!m) return;

          if (senderColor === 'w') room.whiteMs += room.incMs;
          else room.blackMs += room.incMs;
          room.lastTickAt = now;
          room.drawOfferBy = null;
          room.lastMove = {from: m.from, to: m.to};
          room.lastSan = m.san;
          room.lastLan = `${m.from}${m.to}${m.promotion ?? ''}`;

          if (room.chess.isGameOver()) {
            if (room.chess.isCheckmate()) {
              endRoom(room, room.chess.turn() === 'w' ? '0-1' : '1-0', 'Checkmate');
            } else if (room.chess.isStalemate()) {
              endRoom(room, '1/2-1/2', 'Stalemate');
            } else {
              endRoom(room, '1/2-1/2', 'Draw');
            }
          } else {
            broadcastRoomState(room);
          }
        } catch {
          sendWs(ws, {type: 'ws_error', message: 'Illegal move rejected by server.'});
        }
        return;
      }

      if (type === 'resign') {
        endRoom(room, senderColor === 'w' ? '0-1' : '1-0', `${senderColor === 'w' ? 'White' : 'Black'} resigned`);
        return;
      }

      if (type === 'offer_draw') {
        room.drawOfferBy = senderColor;
        broadcastRoomState(room);
        return;
      }

      if (type === 'accept_draw' && room.drawOfferBy && room.drawOfferBy !== senderColor) {
        endRoom(room, '1/2-1/2', 'Draw by mutual agreement');
        return;
      }

      if (type === 'decline_draw') {
        room.drawOfferBy = null;
        broadcastRoomState(room);
        return;
      }

      if (type === 'chat') {
        const text = String(msg.text ?? '').trim().slice(0, 220);
        if (!text) return;
        const chatMsg = {
          type: 'chat',
          sender: meta.displayName,
          color: senderColor,
          text,
          timestamp: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
        };
        sendWs(room.white?.ws, chatMsg);
        sendWs(room.black?.ws, chatMsg);
      }
    });

    ws.on('close', () => {
      removeFromQueues(meta);
      detachFromRoom(meta, true);
      playersByWs.delete(ws);
    });
  });

  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (room.status === 'finished') {
        if (room.finishedAt && now - room.finishedAt > 5 * 60_000) {
          rooms.delete(code);
        }
        continue;
      }
      if (room.status !== 'active') continue;
      const elapsed = Math.max(0, now - room.lastTickAt);
      if (room.chess.turn() === 'w') {
        if (room.whiteMs - elapsed <= 0) {
          room.whiteMs = 0;
          endRoom(room, '0-1', 'White flagged on time');
        }
      } else if (room.blackMs - elapsed <= 0) {
        room.blackMs = 0;
        endRoom(room, '1-0', 'Black flagged on time');
      }
    }
  }, 1000).unref();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ChessEon server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
