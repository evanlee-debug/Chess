import {useState} from 'react';
import {BOT_PORTRAIT_URLS, FOUNDER_MEME_PORTRAIT_IDS} from '../catalog/portraitAssets';
import type {BotProfile, NavModule, ReligionId, UiThemeId} from '../types/chess';
import {getReligionBrand} from '../utils/religionBrand';

const HIGH_RES_PORTRAITS = BOT_PORTRAIT_URLS;

const BRAND_ACCENTS: Record<UiThemeId, {main: string; light: string; dark: string}> = {
  'eon-gold': {main: '#D4A135', light: '#F3CF6A', dark: '#8A6210'},
  heaven: {main: '#D4A135', light: '#F0CA65', dark: '#9A6C0E'},
  chesscom: {main: '#81B64C', light: '#96C961', dark: '#5D8F30'},
  dark: {main: '#81B64C', light: '#96C961', dark: '#5D8F30'},
  'royal-purple': {main: '#A855F7', light: '#C084FC', dark: '#7E22CE'},
  'emerald-cathedral': {main: '#10B981', light: '#34D399', dark: '#047857'},
  'midnight-sapphire': {main: '#38BDF8', light: '#7DD3FC', dark: '#0284C7'},
  'crimson-rosewood': {main: '#F43F5E', light: '#FB7185', dark: '#BE123C'},
};

/**
 * Gold & Crown Brand Crest adapting dynamically to UI theme and Religion worldview.
 */
export function ChessComBrandLogo({
  uiTheme = 'eon-gold',
  religion = 'secular',
}: {
  uiTheme?: UiThemeId;
  religion?: ReligionId;
}) {
  const isHeaven = uiTheme === 'heaven';
  const accent = BRAND_ACCENTS[uiTheme] ?? BRAND_ACCENTS['eon-gold'];
  const brand = getReligionBrand(religion);

  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="34"
        viewBox="0 0 36 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Subtle radiant ring behind crest */}
        <circle
          cx="18"
          cy="14"
          r="13"
          stroke={accent.main}
          strokeWidth="1.5"
          strokeOpacity="0.45"
        />
        <path
          d="M18 3.5C14.7 3.5 12 6.2 12 9.5C12 11.4 12.9 13.1 14.3 14.2C12.9 15 12 16.3 12 17.8C12 19.3 13 20.6 14.5 21.3L12.2 29.2C10 29.9 8.5 31.6 8.5 33.8V35.5H27.5V33.8C27.5 31.6 26 29.9 23.8 29.2L21.5 21.3C23 20.6 24 19.3 24 17.8C24 16.3 23.1 15 21.7 14.2C23.1 13.1 24 11.4 24 9.5C24 6.2 21.3 3.5 18 3.5Z"
          fill={accent.main}
        />
        <path
          d="M18 3.5C14.7 3.5 12 6.2 12 9.5C12 11.4 12.9 13.1 14.3 14.2C12.9 15 12 16.3 12 17.8C12 19.3 13 20.6 14.5 21.3L12.2 29.2C10 29.9 8.5 31.6 8.5 33.8V35.5H18V3.5Z"
          fill={accent.light}
        />
        <rect
          x="8.5"
          y="33.2"
          width="19"
          height="2.6"
          rx="1"
          fill={accent.dark}
        />
      </svg>
      <div className="flex items-baseline leading-none">
        <span
          className={`font-display text-[20px] font-extrabold tracking-tight ${
            isHeaven ? 'text-[#18202C]' : 'text-[#F7F5F0]'
          }`}
        >
          {brand.wordmarkLeft}
          {brand.wordmarkSpace ? '\u00A0' : ''}
        </span>
        <span
          className="font-display text-[20px] font-extrabold tracking-tight"
          style={{color: isHeaven ? '#B27E12' : accent.light}}
        >
          {brand.wordmarkRight}
        </span>
      </div>
    </div>
  );
}

/**
 * Multi-color illustrated navigation icons matching the Chess.com icon sheet.
 */
export function ChessComNavIcon({id, className = 'w-6 h-6'}: {id: NavModule; className?: string}) {
  switch (id) {
    case 'home':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4" width="10.5" height="10.5" rx="3" fill="#D4A135" />
          <rect x="17.5" y="4" width="10.5" height="10.5" rx="3" fill="#22C55E" />
          <rect x="4" y="17.5" width="10.5" height="10.5" rx="3" fill="#38BDF8" />
          <rect x="17.5" y="17.5" width="10.5" height="10.5" rx="3" fill="#ECC55D" />
        </svg>
      );

    case 'online':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="9" r="5" fill="#D4A135" />
          <path d="M11.5 14.5H20.5L22.5 23H9.5L11.5 14.5Z" fill="#ECC55D" />
          <rect x="7" y="23" width="18" height="4.5" rx="2" fill="#9E6E10" />
        </svg>
      );

    case 'midgame':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M7 25L21 7L25 7L25 11L11 25H7Z" fill="#D4A135" />
          <path d="M25 25L11 7L7 7L7 11L21 25H25Z" fill="#22C55E" fillOpacity="0.9" />
          <circle cx="16" cy="16" r="2.8" fill="#F0F3F6" />
        </svg>
      );

    case 'otb':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="19.5" cy="10" r="4" fill="#81B64C" />
          <path d="M13.5 24C13.5 19.5 16.2 16.5 19.5 16.5C22.8 16.5 25.5 19.5 25.5 24H13.5Z" fill="#5D8F30" />
          <circle cx="11.5" cy="12" r="4.2" fill="#D4A135" />
          <path d="M5 25.5C5 20.8 7.8 18 11.5 18C15.2 18 18 20.8 18 25.5H5Z" fill="#9E6E10" />
        </svg>
      );

    case 'bots':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 4V8M10 6L12 8M22 6L20 8" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" />
          <rect x="5" y="8" width="22" height="15" rx="3.5" fill="#94A3B8" />
          <rect x="7.5" y="10.5" width="17" height="10" rx="2" fill="#3B82F6" />
          <circle cx="12.5" cy="15.5" r="1.6" fill="#EFF6FF" />
          <circle cx="19.5" cy="15.5" r="1.6" fill="#EFF6FF" />
          <path d="M12 23H20L22 27.5H10L12 23Z" fill="#CBD5E1" />
        </svg>
      );

    case 'coach':
      // Golden Crowned Mentor / Live Coach Badge
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="11.5" r="5" fill="#E5A93C" />
          <path d="M8.5 25.5C8.5 20.5 11.8 17.5 16 17.5C20.2 17.5 23.5 20.5 23.5 25.5H8.5Z" fill="#2563EB" />
          <path d="M12.5 18L16 22.5L19.5 18" fill="#FFFFFF" />
          <path d="M21 5.5L23.5 9L27.5 6.5L25.5 12H20L21 5.5Z" fill="#FACC15" stroke="#9A6C0E" strokeWidth="1" />
        </svg>
      );

    case 'puzzles':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 10C8 8.9 8.9 8 10 8H13.5C13.8 6.3 15.2 5 17 5C18.8 5 20.2 6.3 20.5 8H24C25.1 8 26 8.9 26 10V13.5C27.7 13.8 29 15.2 29 17C29 18.8 27.7 20.2 26 20.5V24C26 25.1 25.1 26 24 26H10C8.9 26 8 25.1 8 24V20.5C6.3 20.2 5 18.8 5 17C5 15.2 6.3 13.8 8 13.5V10Z"
            fill="#F97316"
          />
          <path
            d="M8 10C8 8.9 8.9 8 10 8H17V26H10C8.9 26 8 25.1 8 24V20.5C6.3 20.2 5 18.8 5 17C5 15.2 6.3 13.8 8 13.5V10Z"
            fill="#FB923C"
          />
        </svg>
      );

    case 'lessons':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 6L3 13L16 20L29 13L16 6Z" fill="#60A5FA" />
          <path d="M8 16V23C8 25 11.6 27 16 27C20.4 27 24 25 24 23V16L16 20L8 16Z" fill="#3B82F6" />
          <path d="M26 14.5V23" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="26" cy="24" r="1.8" fill="#FACC15" />
        </svg>
      );

    case 'gambits':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="6" width="20" height="20" rx="2.5" fill="#C99322" />
          <rect x="9" y="8" width="7" height="7" fill="#FFFDF6" />
          <rect x="16" y="8" width="7" height="7" fill="#81B64C" />
          <rect x="9" y="15" width="7" height="7" fill="#81B64C" />
          <rect x="16" y="15" width="7" height="7" fill="#FFFDF6" />
          <rect x="5" y="14" width="22" height="12" rx="2" fill="#E6C99C" opacity="0.92" />
        </svg>
      );

    case 'checkmates':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M10 4H15L18 13H13L10 4Z" fill="#81B64C" />
          <path d="M22 4H17L14 13H19L22 4Z" fill="#5D8F30" />
          <circle cx="16" cy="19.5" r="8" fill="#F5C451" />
          <circle cx="16" cy="19.5" r="5.5" fill="#FDE047" />
        </svg>
      );

    case 'variants':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 4L27 10V22L16 28L5 22V10L16 4Z" fill="#81B64C" />
          <path d="M16 4L27 10L16 16L5 10L16 4Z" fill="#96C961" />
          <path d="M16 16L27 10V22L16 28V16Z" fill="#5D8F30" />
          <circle cx="16" cy="10" r="1.4" fill="#FFFFFF" />
          <circle cx="10.5" cy="17.5" r="1.3" fill="#FFFFFF" />
          <circle cx="21.5" cy="17.5" r="1.3" fill="#FFFFFF" />
        </svg>
      );

    case 'sandbox':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="6" width="22" height="20" rx="2.5" fill="#81B64C" />
          <rect x="5" y="16" width="11" height="10" fill="#EEEED2" />
          <rect x="16" y="6" width="11" height="10" fill="#96C961" />
          <path d="M15 20L26 9L28 11L17 22L14 23L15 20Z" fill="#FFFFFF" stroke="#302E2B" strokeWidth="1" />
        </svg>
      );

    case 'analysis':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="9.5" fill="#93C5FD" stroke="#CBD5E1" strokeWidth="2.5" />
          <path d="M8 14H14V8H8V14Z" fill="#3B82F6" opacity="0.65" />
          <path d="M14 20H20V14H14V20Z" fill="#3B82F6" opacity="0.65" />
          <path d="M21 21L27.5 27.5" stroke="#94A3B8" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'reading':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 8.5C4.5 7.4 5.4 6.5 6.5 6.5H13.5C14.9 6.5 16 7.6 16 9V25.5C14.7 24.4 13.2 24 11.5 24H6.5C5.4 24 4.5 23.1 4.5 22V8.5Z"
            fill="#F59E0B"
          />
          <path
            d="M27.5 8.5C27.5 7.4 26.6 6.5 25.5 6.5H18.5C17.1 6.5 16 7.6 16 9V25.5C17.3 24.4 18.8 24 20.5 24H25.5C26.6 24 27.5 23.1 27.5 22V8.5Z"
            fill="#D97706"
          />
          <path d="M7.5 10.5H13M7.5 14H13M7.5 17.5H12" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M19 10.5H24.5M19 14H24.5M19 17.5H23.5" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'community':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 5L4 12H28L16 5Z" fill="#D4A135" />
          <rect x="7" y="12" width="3" height="12" fill="#ECC55D" />
          <rect x="14.5" y="12" width="3" height="12" fill="#ECC55D" />
          <rect x="22" y="12" width="3" height="12" fill="#ECC55D" />
          <rect x="4" y="24" width="24" height="3.5" rx="1" fill="#9E6E10" />
        </svg>
      );
  }
}

interface PortraitConfig {
  bgTop: string;
  bgBot: string;
  frame: string;
  skin: string;
  skinShadow: string;
  hair: string;
  hairStyle: 'short' | 'wavy' | 'long' | 'hood' | 'tonsure' | 'flowing' | 'curly' | 'bun' | 'bob';
  garment: string;
  trim: string;
  beard?: boolean;
  mustache?: boolean;
  glasses?: boolean;
  roundGlasses?: boolean;
  headphones?: boolean;
  cap?: string;
  halo?: boolean;
  wings?: boolean;
  crown?: boolean;
  armor?: boolean;
}

function getPortraitConfig(bot: BotProfile): PortraitConfig {
  const id = bot.id;

  if (bot.tier === 'Historical') {
    const historicalPresets: Record<string, PortraitConfig> = {
      'bot-gandhi': {
        bgTop: '#4A3F2B',
        bgBot: '#1E1A12',
        frame: '#D4A135',
        skin: '#B67B52',
        skinShadow: '#8B5937',
        hair: '#CBD5E1',
        hairStyle: 'tonsure',
        garment: '#E7E5E4',
        trim: '#D4A135',
        glasses: true,
      },
      'bot-tagore': {
        bgTop: '#3E2F44',
        bgBot: '#19131D',
        frame: '#D4A135',
        skin: '#C4885F',
        skinShadow: '#9A6541',
        hair: '#E2E8F0',
        hairStyle: 'flowing',
        garment: '#78350F',
        trim: '#F0C95E',
        beard: true,
      },
      'bot-seondeok': {
        bgTop: '#4A2B3D',
        bgBot: '#1D1119',
        frame: '#E5B845',
        skin: '#F0CBB0',
        skinShadow: '#CA9E80',
        hair: '#1C1917',
        hairStyle: 'long',
        garment: '#881337',
        trim: '#F5C451',
        crown: true,
      },
      'bot-murasaki': {
        bgTop: '#2E3B4E',
        bgBot: '#141923',
        frame: '#D4A135',
        skin: '#F3D2BA',
        skinShadow: '#CFA587',
        hair: '#18181B',
        hairStyle: 'long',
        garment: '#4338CA',
        trim: '#E5B845',
      },
      'bot-sor-juana': {
        bgTop: '#3B2E42',
        bgBot: '#18121B',
        frame: '#D4A135',
        skin: '#E6B898',
        skinShadow: '#BA8B6B',
        hair: '#1F2937',
        hairStyle: 'hood',
        garment: '#1E1B4B',
        trim: '#F5F3EE',
      },
      'bot-sacagawea': {
        bgTop: '#3B4230',
        bgBot: '#181C13',
        frame: '#D4A135',
        skin: '#C78962',
        skinShadow: '#9D6442',
        hair: '#1C1917',
        hairStyle: 'long',
        garment: '#78350F',
        trim: '#F59E0B',
      },
      'bot-marie-curie': {
        bgTop: '#283A49',
        bgBot: '#121B24',
        frame: '#D4A135',
        skin: '#F2C9AD',
        skinShadow: '#CE9E7E',
        hair: '#6B4C3B',
        hairStyle: 'wavy',
        garment: '#1E293B',
        trim: '#94A3B8',
      },
      'bot-alan-turing': {
        bgTop: '#2B3A42',
        bgBot: '#131A1E',
        frame: '#D4A135',
        skin: '#F1C7AA',
        skinShadow: '#C8997B',
        hair: '#3F2D20',
        hairStyle: 'short',
        garment: '#334155',
        trim: '#D4A135',
      },
      'bot-ibn-sina': {
        bgTop: '#1F3A3D',
        bgBot: '#0E1B1D',
        frame: '#D4A135',
        skin: '#DDA67D',
        skinShadow: '#B37D57',
        hair: '#292524',
        hairStyle: 'hood',
        garment: '#0F766E',
        trim: '#F0C95E',
        beard: true,
      },
      'bot-maimonides': {
        bgTop: '#353147',
        bgBot: '#16141F',
        frame: '#D4A135',
        skin: '#DFA983',
        skinShadow: '#B4805B',
        hair: '#4B5563',
        hairStyle: 'hood',
        garment: '#312E81',
        trim: '#E5B845',
        beard: true,
      },
    };
    if (historicalPresets[id]) {
      return historicalPresets[id];
    }
    const extraHist = [
      {skin: '#8D5524', skinShadow: '#643B16', hair: '#18181B', garment: '#1E293B', bgTop: '#332E40', bgBot: '#14121A'},
      {skin: '#C68642', skinShadow: '#9A632A', hair: '#27272A', garment: '#7C2D12', bgTop: '#423326', bgBot: '#1A140F'},
      {skin: '#F1C27D', skinShadow: '#C79654', hair: '#451A03', garment: '#0F766E', bgTop: '#1E3A3A', bgBot: '#0C1A1A'},
      {skin: '#6F4E37', skinShadow: '#4D3321', hair: '#09090B', garment: '#312E81', bgTop: '#2D2A45', bgBot: '#13121E'},
      {skin: '#E0AC69', skinShadow: '#B58142', hair: '#3F2D20', garment: '#881337', bgTop: '#452430', bgBot: '#1C0E13'},
    ];
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    const pal = extraHist[h % extraHist.length];
    const femaleIds = new Set([
      'bot-rosa-parks', 'bot-sojourner-truth', 'bot-katherine-johnson', 'bot-maya-angelou',
      'bot-wangari-maathai', 'bot-frida-kahlo', 'bot-ada-lovelace', 'bot-hypatia',
      'bot-hua-mulan', 'bot-malala', 'bot-florence-nightingale', 'bot-queen-nzinga',
      'bot-cleopatra',
    ]);
    const beardedIds = new Set([
      'bot-frederick-douglass', 'bot-charles-darwin', 'bot-leonardo-da-vinci',
      'bot-socrates', 'bot-aristotle', 'bot-king-sejong', 'bot-yi-sun-sin', 'bot-mansa-musa',
    ]);
    return {
      bgTop: pal.bgTop,
      bgBot: pal.bgBot,
      frame: '#D4A135',
      skin: pal.skin,
      skinShadow: pal.skinShadow,
      hair: id === 'bot-einstein' || id === 'bot-frederick-douglass' || id === 'bot-socrates' ? '#E2E8F0' : pal.hair,
      hairStyle: femaleIds.has(id) ? 'long' : id === 'bot-einstein' || id === 'bot-newton' ? 'flowing' : 'short',
      garment: pal.garment,
      trim: '#E5B845',
      beard: beardedIds.has(id),
      crown: id === 'bot-queen-nzinga' || id === 'bot-mansa-musa' || id === 'bot-cleopatra' || id === 'bot-king-sejong',
      glasses: id === 'bot-rosa-parks' || id === 'bot-jose-rizal',
    };
  }

  if (bot.tier === 'Scripture & Faith') {
    const palettes = [
      {bgTop: '#4A3623', bgBot: '#1C140C', skin: '#C88D63', skinShadow: '#9D6641', garment: '#78350F', trim: '#E5B845'},
      {bgTop: '#243B42', bgBot: '#0F1B1F', skin: '#D49B72', skinShadow: '#A9734E', garment: '#0F766E', trim: '#F0C95E'},
      {bgTop: '#3C2D47', bgBot: '#18121E', skin: '#BD8056', skinShadow: '#915C38', garment: '#4338CA', trim: '#F5C451'},
      {bgTop: '#443528', bgBot: '#1B140F', skin: '#DFA77E', skinShadow: '#B37D58', garment: '#881337', trim: '#D4A135'},
    ];
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) >>> 0;
    const p = palettes[h % palettes.length];
    const femaleFaith = new Set([
      'bot-eve', 'bot-sarah', 'bot-rebekah', 'bot-miriam', 'bot-rahab', 'bot-deborah',
      'bot-ruth', 'bot-naomi', 'bot-sheba', 'bot-mary-nazareth', 'bot-mary-magdalene',
      'bot-martha', 'bot-lydia', 'bot-priscilla', 'bot-beruriah', 'bot-hannah-senesh',
      'bot-khadija', 'bot-aisha', 'bot-fatima-fihri', 'bot-gargi', 'bot-mirabai',
      'bot-mai-bhago', 'bot-mata-khivi', 'bot-wilma-mankiller',
    ]);
    const beardedFaith = !femaleFaith.has(id) && id !== 'bot-buddha' && id !== 'bot-krishna' && id !== 'bot-arjuna';
    const crownedFaith = id === 'bot-sheba' || id === 'bot-ranjit-singh' || id === 'bot-ashoka' || id === 'bot-krishna';
    return {
      bgTop: p.bgTop,
      bgBot: p.bgBot,
      frame: '#D4A135',
      skin: id === 'bot-krishna' ? '#60A5FA' : p.skin,
      skinShadow: id === 'bot-krishna' ? '#2563EB' : p.skinShadow,
      hair: id === 'bot-guru-nanak' || id === 'bot-abraham' || id === 'bot-isaac' ? '#E2E8F0' : '#1C1917',
      hairStyle: femaleFaith.has(id) ? 'hood' : id === 'bot-samson' ? 'flowing' : id === 'bot-guru-nanak' || id === 'bot-guru-gobind-singh' ? 'hood' : 'wavy',
      garment: p.garment,
      trim: p.trim,
      beard: beardedFaith,
      crown: crownedFaith,
    };
  }

  if (bot.tier === 'Chess.com Club') {
    const clubPresets: Record<string, Partial<PortraitConfig>> = {
      'bot-mateo': {bgTop: '#1E3A5F', bgBot: '#0F1C2E', skin: '#D99B72', skinShadow: '#AF724B', hair: '#1C1917', hairStyle: 'curly', garment: '#2563EB', trim: '#60A5FA', headphones: true},
      'bot-elani': {bgTop: '#4C2D49', bgBot: '#1E111D', skin: '#B87A54', skinShadow: '#8E5737', hair: '#18181B', hairStyle: 'bun', garment: '#DB2777', trim: '#FCD34D'},
      'bot-emir': {bgTop: '#164E63', bgBot: '#082F49', skin: '#DFA77E', skinShadow: '#B37D58', hair: '#27272A', hairStyle: 'short', garment: '#0F766E', trim: '#F0C95E', beard: true},
      'bot-sven': {bgTop: '#1E293B', bgBot: '#0B1120', skin: '#F4CCB0', skinShadow: '#CE9F80', hair: '#D97706', hairStyle: 'wavy', garment: '#334155', trim: '#38BDF8', cap: '#1D4ED8'},
      'bot-antonio': {bgTop: '#4A2C2A', bgBot: '#1C100F', skin: '#E5B28D', skinShadow: '#BC8661', hair: '#292524', hairStyle: 'short', garment: '#991B1B', trim: '#FBBF24', headphones: true},
      'bot-wendy': {bgTop: '#312E81', bgBot: '#141236', skin: '#F2C6A7', skinShadow: '#CC9A79', hair: '#92400E', hairStyle: 'bob', garment: '#6D28D9', trim: '#F9A8D4', roundGlasses: true},
      'bot-isla': {bgTop: '#14532D', bgBot: '#072412', skin: '#F5D0B5', skinShadow: '#CE9F82', hair: '#B45309', hairStyle: 'long', garment: '#059669', trim: '#FDE047'},
      'bot-wally': {bgTop: '#3F3F46', bgBot: '#18181B', skin: '#EDC0A0', skinShadow: '#C29272', hair: '#E2E8F0', hairStyle: 'tonsure', garment: '#92400E', trim: '#F59E0B', roundGlasses: true, mustache: true},
      'bot-noam': {bgTop: '#1E3A8A', bgBot: '#0D183B', skin: '#E9B996', skinShadow: '#BF8E6B', hair: '#27272A', hairStyle: 'curly', garment: '#1E40AF', trim: '#93C5FD', glasses: true},
      'bot-fabian': {bgTop: '#3B0764', bgBot: '#170329', skin: '#E4B18D', skinShadow: '#B98562', hair: '#18181B', hairStyle: 'wavy', garment: '#4C1D95', trim: '#C084FC'},
      'bot-juan': {bgTop: '#7C2D12', bgBot: '#290F06', skin: '#C8895E', skinShadow: '#9E633D', hair: '#18181B', hairStyle: 'short', garment: '#EA580C', trim: '#FDE047', cap: '#15803D'},
      'bot-filip': {bgTop: '#0369A1', bgBot: '#082F49', skin: '#F3C9AC', skinShadow: '#CE9D7B', hair: '#D97706', hairStyle: 'short', garment: '#0284C7', trim: '#A3E635'},
      'bot-zuri': {bgTop: '#831843', bgBot: '#36081B', skin: '#8D5524', skinShadow: '#643B16', hair: '#09090B', hairStyle: 'bun', garment: '#BE185D', trim: '#FACC15', roundGlasses: true},
      'bot-mae': {bgTop: '#065F46', bgBot: '#022C22', skin: '#F1C6A8', skinShadow: '#C99878', hair: '#451A03', hairStyle: 'bob', garment: '#047857', trim: '#FDE68A'},
      'bot-elena-club': {bgTop: '#4338CA', bgBot: '#1A1554', skin: '#ECC09E', skinShadow: '#C39472', hair: '#5C3A21', hairStyle: 'long', garment: '#4F46E5', trim: '#F472B6'},
      'bot-wilson': {bgTop: '#15803D', bgBot: '#073618', skin: '#7A4B2A', skinShadow: '#543118', hair: '#09090B', hairStyle: 'curly', garment: '#16A34A', trim: '#FFFFFF', cap: '#DC2626'},
      'bot-jade': {bgTop: '#0F766E', bgBot: '#052E2B', skin: '#F2CAAD', skinShadow: '#CA9B7C', hair: '#18181B', hairStyle: 'long', garment: '#14B8A6', trim: '#FDE047'},
      'bot-vihaan': {bgTop: '#B45309', bgBot: '#451A03', skin: '#BA7E53', skinShadow: '#8F5A35', hair: '#18181B', hairStyle: 'wavy', garment: '#D97706', trim: '#FEF08A', glasses: true},
      'bot-david-club': {bgTop: '#1D4ED8', bgBot: '#0B205C', skin: '#EAB896', skinShadow: '#C08D6B', hair: '#57534E', hairStyle: 'short', garment: '#1E3A8A', trim: '#60A5FA'},
      'bot-ali-club': {bgTop: '#0E7490', bgBot: '#052D38', skin: '#C98E64', skinShadow: '#9E6843', hair: '#1C1917', hairStyle: 'short', garment: '#0891B2', trim: '#FCD34D', beard: true},
      'bot-karim': {bgTop: '#9A3412', bgBot: '#3D1305', skin: '#C6895E', skinShadow: '#9A623C', hair: '#18181B', hairStyle: 'wavy', garment: '#C2410C', trim: '#FDE047'},
      'bot-pablo': {bgTop: '#881337', bgBot: '#360615', skin: '#DDA67D', skinShadow: '#B37D57', hair: '#27272A', hairStyle: 'curly', garment: '#9F1239', trim: '#FBBF24', mustache: true},
      'bot-joel': {bgTop: '#365314', bgBot: '#142106', skin: '#6F4E37', skinShadow: '#4D3321', hair: '#09090B', hairStyle: 'short', garment: '#4D7C0F', trim: '#BEF264', headphones: true},
      'bot-isabel': {bgTop: '#701A75', bgBot: '#2D0930', skin: '#ECC09E', skinShadow: '#C29371', hair: '#3F2D20', hairStyle: 'wavy', garment: '#A21CAF', trim: '#F9A8D4'},
      'bot-arthur': {bgTop: '#334155', bgBot: '#0F172A', skin: '#F0C3A4', skinShadow: '#C69575', hair: '#78716C', hairStyle: 'short', garment: '#1E293B', trim: '#FACC15', beard: true},
      'bot-jonas': {bgTop: '#0F172A', bgBot: '#020617', skin: '#F5D3BA', skinShadow: '#CFA284', hair: '#EAB308', hairStyle: 'short', garment: '#0369A1', trim: '#7DD3FC'},
      'bot-laura': {bgTop: '#9D174D', bgBot: '#3D071D', skin: '#F1C6A8', skinShadow: '#CA9A7A', hair: '#7C2D12', hairStyle: 'bun', garment: '#BE185D', trim: '#FDE047', glasses: true},
      'bot-julia': {bgTop: '#115E59', bgBot: '#042F2E', skin: '#E9B996', skinShadow: '#BF8E6B', hair: '#18181B', hairStyle: 'bob', garment: '#0D9488', trim: '#99F6E4'},
      'bot-miguel': {bgTop: '#7F1D1D', bgBot: '#330909', skin: '#D49A71', skinShadow: '#A9714C', hair: '#1C1917', hairStyle: 'wavy', garment: '#B91C1C', trim: '#FDE047'},
      'bot-li': {bgTop: '#1E293B', bgBot: '#090D16', skin: '#F0C8AA', skinShadow: '#C6997A', hair: '#09090B', hairStyle: 'short', garment: '#0F172A', trim: '#38BDF8', glasses: true},
      'bot-agatha': {bgTop: '#4C1D95', bgBot: '#1E093D', skin: '#F2CBB0', skinShadow: '#C99C7E', hair: '#CBD5E1', hairStyle: 'bun', garment: '#5B21B6', trim: '#E9D5FF', roundGlasses: true},
      'bot-arjun-bot': {bgTop: '#92400E', bgBot: '#3B1805', skin: '#B57850', skinShadow: '#8B5432', hair: '#09090B', hairStyle: 'wavy', garment: '#B45309', trim: '#FCD34D'},
      'bot-benjamin': {bgTop: '#1E3A8A', bgBot: '#0A1638', skin: '#F1C6A8', skinShadow: '#C99878', hair: '#451A03', hairStyle: 'short', garment: '#1D4ED8', trim: '#93C5FD', glasses: true},
      'bot-wei': {bgTop: '#991B1B', bgBot: '#3D0A0A', skin: '#F3CCA8', skinShadow: '#C99E7A', hair: '#18181B', hairStyle: 'bob', garment: '#DC2626', trim: '#FACC15'},
      'bot-mina': {bgTop: '#312E81', bgBot: '#111033', skin: '#EAB996', skinShadow: '#C08E6B', hair: '#1C1917', hairStyle: 'long', garment: '#4338CA', trim: '#A5B4FC'},
      'bot-dasha': {bgTop: '#86198F', bgBot: '#36083B', skin: '#F4CEB3', skinShadow: '#CD9F82', hair: '#B45309', hairStyle: 'flowing', garment: '#A21CAF', trim: '#FDE047'},
      'bot-keiko': {bgTop: '#134E4A', bgBot: '#042220', skin: '#F2C9AD', skinShadow: '#CA9B7C', hair: '#09090B', hairStyle: 'bob', garment: '#0F766E', trim: '#5EEAD4'},
      'bot-fatima-club': {bgTop: '#064E3B', bgBot: '#022119', skin: '#CC8E64', skinShadow: '#A16742', hair: '#18181B', hairStyle: 'hood', garment: '#047857', trim: '#FCD34D'},
      'bot-nikola': {bgTop: '#1E1B4B', bgBot: '#09081C', skin: '#F0C3A4', skinShadow: '#C69575', hair: '#27272A', hairStyle: 'short', garment: '#312E81', trim: '#38BDF8', mustache: true},
    };
    const preset = clubPresets[id];
    const clubPalettes = [
      {bgTop: '#2E4735', bgBot: '#142118', skin: '#F1C6A8', skinShadow: '#CA9A7A', hair: '#292524', garment: '#166534'},
      {bgTop: '#334155', bgBot: '#141B26', skin: '#C98B63', skinShadow: '#9F6541', hair: '#18181B', garment: '#1D4ED8'},
      {bgTop: '#4A3628', bgBot: '#1D140E', skin: '#8B5A3C', skinShadow: '#643E27', hair: '#09090B', garment: '#B45309'},
      {bgTop: '#3B2F4A', bgBot: '#181220', skin: '#E6B89A', skinShadow: '#BC8C6D', hair: '#7C2D12', garment: '#6D28D9'},
    ];
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 29 + id.charCodeAt(i)) >>> 0;
    const c = clubPalettes[h % clubPalettes.length];
    return {
      bgTop: preset?.bgTop ?? c.bgTop,
      bgBot: preset?.bgBot ?? c.bgBot,
      frame: '#81B64C',
      skin: preset?.skin ?? c.skin,
      skinShadow: preset?.skinShadow ?? c.skinShadow,
      hair: preset?.hair ?? c.hair,
      hairStyle: preset?.hairStyle ?? 'short',
      garment: preset?.garment ?? c.garment,
      trim: preset?.trim ?? '#D4A135',
      beard: preset?.beard,
      mustache: preset?.mustache,
      glasses: preset?.glasses,
      roundGlasses: preset?.roundGlasses,
      headphones: preset?.headphones,
      cap: preset?.cap,
    };
  }

  if (bot.tier === 'Superhuman') {
    return {
      bgTop: '#6B4F1D',
      bgBot: '#291D08',
      frame: '#D4A135',
      skin: '#F6D3B8',
      skinShadow: '#D9A784',
      hair: id === 'bot-archangel-gabriel' ? '#D97706' : '#EAB308',
      hairStyle: 'flowing',
      garment: id === 'bot-seraphim' ? '#94A3B8' : '#E2E8F0',
      trim: '#F5C451',
      halo: true,
      wings: true,
      crown: bot.elo === 'Infinity',
      armor: id === 'bot-archangel-michael' || id === 'bot-archangel-gabriel',
    };
  }

  if (bot.tier === 'Master & GM' || bot.tier === 'Global Masters') {
    return {
      bgTop: id === 'bot-tal' ? '#4C2E2E' : '#2C3D55',
      bgBot: '#141B26',
      frame: '#D4A135',
      skin: '#F1C6A8',
      skinShadow: '#CE9B7A',
      hair: id === 'bot-fischer' ? '#5C4028' : id === 'bot-kasparov' ? '#4B5563' : '#1F2937',
      hairStyle: id === 'bot-kasparov' ? 'short' : 'wavy',
      garment: '#1E293B',
      trim: '#D4A135',
      beard: id === 'bot-kasparov',
      crown: id === 'bot-magnus' || id === 'bot-kasparov' || id === 'bot-anand' || id === 'bot-gukesh',
      headphones: id === 'bot-hikaru',
    };
  }

  if (bot.tier === 'Intermediate' || bot.tier === 'Pastors & Faith') {
    return {
      bgTop: '#4A3A59',
      bgBot: '#1E1628',
      frame: '#C99322',
      skin: '#EFC2A3',
      skinShadow: '#C99674',
      hair: id === 'bot-st-patrick' ? '#B45309' : id === 'bot-st-joan' ? '#5A3825' : '#3F2D20',
      hairStyle: id === 'bot-st-joan' ? 'long' : id === 'bot-st-aquinas' ? 'tonsure' : 'wavy',
      garment:
        id === 'bot-st-joan'
          ? '#94A3B8'
          : id === 'bot-st-patrick'
            ? '#166534'
            : id === 'bot-st-aquinas'
              ? '#F8FAFC'
              : '#78350F',
      trim: '#E5B845',
      halo: bot.tier === 'Intermediate',
      armor: id === 'bot-st-joan' || id === 'bot-st-george',
      beard: id === 'bot-st-francis' || id === 'bot-st-patrick',
    };
  }

  if (bot.tier === 'Advanced') {
    return {
      bgTop: '#2F4639',
      bgBot: '#17231C',
      frame: '#8C9AB0',
      skin: '#F3C9AC',
      skinShadow: '#D09D7C',
      hair:
        id === 'bot-botez'
          ? '#241710'
          : id === 'bot-st-augustine'
            ? '#CBD5E1'
            : id === 'bot-eric-rosen'
              ? '#5C4332'
              : '#3A281E',
      hairStyle: id === 'bot-botez' ? 'long' : 'wavy',
      garment: id === 'bot-botez' ? '#9F1239' : id === 'bot-st-augustine' ? '#7C2D12' : '#1E293B',
      trim: '#D4A135',
      glasses: id === 'bot-gotham' || id === 'bot-eric-rosen',
      headphones: id === 'bot-botez' || id === 'bot-witty-alien',
      halo: id === 'bot-st-augustine',
      beard: id === 'bot-st-augustine',
    };
  }

  if (bot.tier === 'Coach') {
    return {
      bgTop: '#3E4C63',
      bgBot: '#1B2230',
      frame: '#D4A135',
      skin: '#F1C5A6',
      skinShadow: '#CA9978',
      hair: id === 'bot-coach-claire' ? '#7C2D12' : id === 'bot-coach-augustine' ? '#E2E8F0' : '#3B2B22',
      hairStyle: id === 'bot-coach-claire' ? 'long' : 'wavy',
      garment: id === 'bot-coach-claire' ? '#1D4ED8' : '#334155',
      trim: '#F0C95E',
      glasses: id === 'bot-coach-levy' || id === 'bot-coach-claire',
      halo: id === 'bot-coach-augustine',
      beard: id === 'bot-coach-david' || id === 'bot-coach-augustine',
    };
  }

  if (bot.tier === 'Beginner') {
    const beginnerColors: Record<
      string,
      {
        bgTop: string;
        bgBot: string;
        skin?: string;
        skinShadow?: string;
        hair: string;
        garment: string;
        glasses?: boolean;
        roundGlasses?: boolean;
        cap?: string;
        mustache?: boolean;
        hairStyle?: PortraitConfig['hairStyle'];
      }
    > = {
      'bot-elo-1': {bgTop: '#365314', bgBot: '#1A2E05', hair: '#92400E', garment: '#65A30D', hairStyle: 'curly', cap: '#65A30D'},
      'bot-elo-8': {bgTop: '#1E3A8A', bgBot: '#0F172A', hair: '#F59E0B', garment: '#2563EB', hairStyle: 'wavy'},
      'bot-elo-9': {bgTop: '#7C2D12', bgBot: '#29150E', hair: '#451A03', garment: '#B45309', roundGlasses: true, hairStyle: 'tonsure'},
      'bot-elo-10': {bgTop: '#4C1D95', bgBot: '#1E1B4B', hair: '#1F2937', garment: '#7C3AED', hairStyle: 'short', cap: '#9333EA'},
      'bot-elo-50': {bgTop: '#0F766E', bgBot: '#042F2E', hair: '#78350F', garment: '#0D9488', hairStyle: 'wavy'},
      'bot-elo-100': {bgTop: '#334155', bgBot: '#0F172A', hair: '#292524', garment: '#475569', glasses: true, hairStyle: 'short'},
      'bot-elo-150': {bgTop: '#6D28D9', bgBot: '#2E1065', hair: '#B45309', garment: '#7E22CE', hairStyle: 'bob'},
      'bot-elo-200': {bgTop: '#0369A1', bgBot: '#082F49', hair: '#1E293B', garment: '#0284C7', hairStyle: 'short'},
      'bot-martin': {bgTop: '#3F2E21', bgBot: '#1C140E', skin: '#E9B996', skinShadow: '#C08F6D', hair: '#451A03', garment: '#78350F', hairStyle: 'tonsure', mustache: true},
      'bot-jimmy': {bgTop: '#1E3A5F', bgBot: '#0D1B2A', skin: '#F2C6A7', skinShadow: '#CC9A79', hair: '#B45309', garment: '#2563EB', hairStyle: 'short', cap: '#EAB308'},
      'bot-nelson': {bgTop: '#4C1D95', bgBot: '#1E0B3D', skin: '#8D5524', skinShadow: '#643B16', hair: '#09090B', garment: '#5B21B6', hairStyle: 'short', glasses: true},
    };
    const customB = beginnerColors[id];
    if (customB) {
      return {
        bgTop: customB.bgTop,
        bgBot: customB.bgBot,
        frame: '#94A3B8',
        skin: customB.skin ?? '#F3C7A7',
        skinShadow: customB.skinShadow ?? '#D19D7B',
        hair: customB.hair,
        hairStyle: customB.hairStyle ?? 'short',
        garment: customB.garment,
        trim: '#FACC15',
        glasses: customB.glasses,
        roundGlasses: customB.roundGlasses,
        cap: customB.cap,
        mustache: customB.mustache,
      };
    }
    return {
      bgTop: '#4A5243',
      bgBot: '#242920',
      frame: '#94A3B8',
      skin: '#F3C7A7',
      skinShadow: '#D19D7B',
      hair: id === 'bot-wayne' ? '#B45309' : '#3B2F2F',
      hairStyle: 'short',
      garment: '#475569',
      trim: '#CBD5E1',
    };
  }

  return {
    bgTop: '#3B4A5E',
    bgBot: '#1E2633',
    frame: '#D4A135',
    skin: '#F2C7A8',
    skinShadow: '#CD9976',
    hair: '#292524',
    hairStyle: 'wavy',
    garment: '#312E81',
    trim: '#FACC15',
  };
}

/**
 * High-craft framed character portrait:
 * Uses museum masterworks and real photographic portraits for bots, with sculpted SVG backup.
 */
export function BotPortraitAvatar({
  bot,
  sizeClass = 'w-14 h-14',
}: {
  bot: BotProfile;
  sizeClass?: string;
}) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const photoSrc = HIGH_RES_PORTRAITS[bot.id];
  const isFounderMeme = FOUNDER_MEME_PORTRAIT_IDS.has(bot.id);
  const imgFailed = failedId === bot.id;
  const cfg = getPortraitConfig(bot);
  const uid = bot.id.replace(/[^a-zA-Z0-9]/g, '');

  return (
    <div
      className={`${sizeClass} relative rounded-md overflow-hidden shrink-0 shadow-sm`}
      style={{
        border: `2px solid ${cfg.frame}`,
        background: `linear-gradient(180deg, ${cfg.bgTop} 0%, ${cfg.bgBot} 100%)`,
      }}
    >
      {photoSrc && !imgFailed ? (
        <img
          src={photoSrc}
          alt={bot.name}
          referrerPolicy="no-referrer"
          onError={() => setFailedId(bot.id)}
          className={
            isFounderMeme
              ? 'w-full h-full object-cover object-[50%_22%] scale-[1.55]'
              : 'w-full h-full object-cover object-top'
          }
        />
      ) : bot.id === 'bot-mittens' ? (
        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <rect width="120" height="120" fill="#1C2921" />
          <circle cx="60" cy="62" r="46" fill="#2A4434" opacity="0.55" />
          <path d="M26 52L28 18L50 38Z" fill="#18181B" stroke="#81B64C" strokeWidth="2" strokeLinejoin="round" />
          <path d="M94 52L92 18L70 38Z" fill="#18181B" stroke="#81B64C" strokeWidth="2" strokeLinejoin="round" />
          <path d="M31 45L32 25L45 38Z" fill="#F4A4B8" />
          <path d="M89 45L88 25L75 38Z" fill="#F4A4B8" />
          <path d="M22 120C24 93 38 82 60 82C82 82 96 93 98 120H22Z" fill="#18181B" />
          <path d="M46 84L60 105L74 84H46Z" fill="#F8FAFC" />
          <ellipse cx="38" cy="108" rx="9" ry="7" fill="#F8FAFC" />
          <ellipse cx="82" cy="108" rx="9" ry="7" fill="#F8FAFC" />
          <ellipse cx="60" cy="60" rx="31" ry="27" fill="#18181B" />
          <path d="M42 64C44 54 53 50 60 56C67 50 76 54 78 64C82 77 72 86 60 86C48 86 38 77 42 64Z" fill="#F8FAFC" />
          <ellipse cx="47" cy="56" rx="6.5" ry="7" fill="#84CC16" />
          <ellipse cx="73" cy="56" rx="6.5" ry="7" fill="#84CC16" />
          <ellipse cx="47" cy="56" rx="3" ry="5.5" fill="#09090B" />
          <ellipse cx="73" cy="56" rx="3" ry="5.5" fill="#09090B" />
          <circle cx="45" cy="53" r="2" fill="#FFFFFF" />
          <circle cx="71" cy="53" r="2" fill="#FFFFFF" />
          <path d="M56 66H64L60 71Z" fill="#F472B6" />
          <path d="M53 74C56 77 64 77 67 74" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          <path d="M22 62L40 65M20 70L40 70M98 62L80 65M100 70L80 70" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ) : bot.id === 'bot-scaredy-cat' ? (
        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <rect width="120" height="120" fill="#1E293B" />
          <circle cx="60" cy="62" r="46" fill="#334155" opacity="0.65" />
          <path d="M24 56L22 22L48 40Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" strokeLinejoin="round" />
          <path d="M96 56L98 22L72 40Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" strokeLinejoin="round" />
          <path d="M29 48L28 29L43 40Z" fill="#FBCFE8" />
          <path d="M91 48L92 29L77 40Z" fill="#FBCFE8" />
          <path d="M24 120C26 95 40 84 60 84C80 84 94 95 96 120H24Z" fill="#CBD5E1" />
          <ellipse cx="60" cy="63" rx="30" ry="26" fill="#F8FAFC" />
          <ellipse cx="47" cy="58" rx="7.5" ry="8" fill="#60A5FA" />
          <ellipse cx="73" cy="58" rx="7.5" ry="8" fill="#60A5FA" />
          <circle cx="47" cy="58" r="4.5" fill="#0F172A" />
          <circle cx="73" cy="58" r="4.5" fill="#0F172A" />
          <circle cx="45" cy="55" r="2.2" fill="#FFFFFF" />
          <circle cx="71" cy="55" r="2.2" fill="#FFFFFF" />
          <path d="M40 48L51 45M80 48L69 45" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          <path d="M56 69H64L60 73Z" fill="#F472B6" />
          <ellipse cx="60" cy="79" rx="3.5" ry="2.5" fill="#475569" />
          <path d="M22 65L38 66M21 72L38 71M98 65L82 66M99 72L82 71" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      ) : bot.id === 'bot-catspaw' ? (
        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <rect width="120" height="120" fill="#2A1F14" />
          <circle cx="60" cy="62" r="46" fill="#78350F" opacity="0.45" />
          <path d="M26 52L28 18L50 38Z" fill="#D97706" stroke="#F59E0B" strokeWidth="2" strokeLinejoin="round" />
          <path d="M94 52L92 18L70 38Z" fill="#D97706" stroke="#F59E0B" strokeWidth="2" strokeLinejoin="round" />
          <path d="M31 45L32 25L45 38Z" fill="#FDBA74" />
          <path d="M89 45L88 25L75 38Z" fill="#FDBA74" />
          <path d="M22 120C24 94 38 83 60 83C82 83 96 94 98 120H22Z" fill="#B45309" />
          <ellipse cx="60" cy="61" rx="31" ry="27" fill="#F59E0B" />
          <path d="M60 36V46M52 38L54 46M68 38L66 46" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="47" cy="57" rx="6.5" ry="6.5" fill="#10B981" />
          <ellipse cx="73" cy="57" rx="6.5" ry="6.5" fill="#10B981" />
          <ellipse cx="47" cy="57" rx="2.6" ry="5" fill="#0F172A" />
          <ellipse cx="73" cy="57" rx="2.6" ry="5" fill="#0F172A" />
          <circle cx="45" cy="54" r="1.8" fill="#FFFFFF" />
          <circle cx="71" cy="54" r="1.8" fill="#FFFFFF" />
          <path d="M56 67H64L60 72Z" fill="#FB7185" />
          <path d="M51 74C55 78 58 76 60 74C62 76 65 78 69 74" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          <path d="M22 63L40 65M20 71L40 70M98 63L80 65M100 71L80 70" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ) : bot.id === 'bot-angry-cat' ? (
        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <rect width="120" height="120" fill="#2A1215" />
          <circle cx="60" cy="62" r="46" fill="#7F1D1D" opacity="0.55" />
          <path d="M22 50L20 16L48 37Z" fill="#EA580C" stroke="#FCA5A5" strokeWidth="2" strokeLinejoin="round" />
          <path d="M98 50L100 16L72 37Z" fill="#EA580C" stroke="#FCA5A5" strokeWidth="2" strokeLinejoin="round" />
          <path d="M22 120C24 94 38 83 60 83C82 83 96 94 98 120H22Z" fill="#C2410C" />
          <ellipse cx="60" cy="61" rx="31" ry="27" fill="#F97316" />
          <path d="M38 48L54 54M82 48L66 54" stroke="#431407" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="47" cy="58" rx="6" ry="5.5" fill="#FACC15" />
          <ellipse cx="73" cy="58" rx="6" ry="5.5" fill="#FACC15" />
          <ellipse cx="47" cy="58" rx="2.2" ry="4.5" fill="#09090B" />
          <ellipse cx="73" cy="58" rx="2.2" ry="4.5" fill="#09090B" />
          <path d="M56 67H64L60 72Z" fill="#EF4444" />
          <path d="M50 77C54 73 66 73 70 77" stroke="#431407" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M22 62L39 65M21 70L39 70M98 62L81 65M99 70L81 70" stroke="#FED7AA" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ) : bot.id === 'bot-mr-grumpers' ? (
        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <rect width="120" height="120" fill="#27272A" />
          <circle cx="60" cy="62" r="46" fill="#3F3F46" opacity="0.6" />
          <path d="M26 52L28 20L50 39Z" fill="#71717A" stroke="#D4A135" strokeWidth="2" strokeLinejoin="round" />
          <path d="M94 52L92 20L70 39Z" fill="#71717A" stroke="#D4A135" strokeWidth="2" strokeLinejoin="round" />
          <path d="M22 120C24 94 38 83 60 83C82 83 96 94 98 120H22Z" fill="#52525B" />
          <ellipse cx="60" cy="62" rx="32" ry="27" fill="#A1A1AA" />
          <path d="M40 66C44 58 76 58 80 66C79 80 71 86 60 86C49 86 41 80 40 66Z" fill="#F4F4F5" />
          <path d="M39 50L55 53M81 50L65 53" stroke="#27272A" strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="47" cy="57" rx="5.5" ry="4.5" fill="#FDE047" />
          <ellipse cx="73" cy="57" rx="5.5" ry="4.5" fill="#FDE047" />
          <circle cx="47" cy="57" r="2.6" fill="#09090B" />
          <circle cx="73" cy="57" r="2.6" fill="#09090B" />
          <path d="M56 67H64L60 72Z" fill="#F472B6" />
          <path d="M49 77C54 73 66 73 71 77" stroke="#27272A" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="40" y="51" width="15" height="11" rx="3" stroke="#D4A135" strokeWidth="2" fill="none" />
          <rect x="65" y="51" width="15" height="11" rx="3" stroke="#D4A135" strokeWidth="2" fill="none" />
          <line x1="55" y1="56" x2="65" y2="56" stroke="#D4A135" strokeWidth="2" />
        </svg>
      ) : (
        <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
          <defs>
            <radialGradient id={`glow-${uid}`} cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor={cfg.trim} stopOpacity="0.45" />
              <stop offset="100%" stopColor={cfg.bgBot} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`skin-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={cfg.skin} />
              <stop offset="100%" stopColor={cfg.skinShadow} />
            </linearGradient>
            <linearGradient id={`robe-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cfg.garment} />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>

          {/* Warm studio rim aura */}
          <rect width="120" height="120" fill={`url(#glow-${uid})`} />

          {/* Feathered angelic wings behind shoulders */}
          {cfg.wings && (
            <g opacity="0.88">
              <path
                d="M12 76C6 52 14 32 34 40C28 54 27 68 33 88L12 76Z"
                fill="#F8FAFC"
                stroke="#E2E8F0"
                strokeWidth="1.2"
              />
              <path
                d="M108 76C114 52 106 32 86 40C92 54 93 68 87 88L108 76Z"
                fill="#F8FAFC"
                stroke="#E2E8F0"
                strokeWidth="1.2"
              />
              <path d="M17 62L31 54M15 70L30 64M103 62L89 54M105 70L90 64" stroke="#CBD5E1" strokeWidth="1.5" />
            </g>
          )}

          {/* Soft Heavenly Halo */}
          {cfg.halo && (
            <ellipse
              cx="60"
              cy="20"
              rx="24"
              ry="6"
              stroke="#FCD34D"
              strokeWidth="3.2"
              opacity="0.95"
            />
          )}

          {/* Back hair layer */}
          {cfg.hairStyle === 'long' && (
            <path
              d="M32 52C31 32 42 22 60 22C78 22 89 32 88 52L91 88C79 92 41 92 29 88L32 52Z"
              fill={cfg.hair}
            />
          )}
          {cfg.hairStyle === 'bob' && (
            <path
              d="M33 50C32 30 43 21 60 21C77 21 88 30 87 50L88 74C78 78 42 78 32 74L33 50Z"
              fill={cfg.hair}
            />
          )}
          {cfg.hairStyle === 'bun' && (
            <>
              <circle cx="60" cy="17" r="11" fill={cfg.hair} />
              <path
                d="M35 48C34 31 44 22 60 22C76 22 86 31 85 48L84 62H36L35 48Z"
                fill={cfg.hair}
              />
            </>
          )}
          {cfg.hairStyle === 'curly' && (
            <g fill={cfg.hair}>
              <circle cx="42" cy="34" r="11" />
              <circle cx="52" cy="26" r="12" />
              <circle cx="64" cy="25" r="12" />
              <circle cx="77" cy="33" r="11" />
              <circle cx="37" cy="45" r="9" />
              <circle cx="83" cy="45" r="9" />
            </g>
          )}
          {cfg.hairStyle === 'flowing' && (
            <path
              d="M34 52C32 30 44 21 60 21C76 21 88 30 86 52C88 64 85 74 80 79H40C35 74 32 64 34 52Z"
              fill={cfg.hair}
            />
          )}

          {/* Sculpted shoulders & tailored vestment/suit */}
          <path
            d="M16 120C17 91 34 80 60 80C86 80 103 91 104 120H16Z"
            fill={`url(#robe-${uid})`}
          />
          {cfg.armor ? (
            <>
              <path
                d="M24 94C33 84 46 82 60 82C74 82 87 84 96 94L92 120H28L24 94Z"
                fill="#CBD5E1"
                stroke={cfg.trim}
                strokeWidth="2"
              />
              <path d="M60 86V116M49 97H71" stroke={cfg.trim} strokeWidth="3.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              {/* Lapels & crisp shirt */}
              <path d="M47 81L60 104L73 81H47Z" fill="#F8FAFC" />
              <path d="M44 82L54 114L40 120L32 91L44 82Z" fill={cfg.trim} opacity="0.22" />
              <path d="M76 82L66 114L80 120L88 91L76 82Z" fill={cfg.trim} opacity="0.22" />
              <path d="M57 86L60 106L63 86H57Z" fill={cfg.trim} />
            </>
          )}

          {/* Sculpted Neck with collar shadow */}
          <path d="M50 68H70V84C70 88 50 88 50 84V68Z" fill={cfg.skinShadow} />
          <path d="M51 67H69V81C69 84 51 84 51 81V67Z" fill={`url(#skin-${uid})`} />

          {/* Ears */}
          <ellipse cx="39" cy="54" rx="3.2" ry="6" fill={cfg.skinShadow} />
          <ellipse cx="81" cy="54" rx="3.2" ry="6" fill={cfg.skinShadow} />

          {/* Anatomically proportioned Face */}
          <path
            d="M40 48C40 33 48 27 60 27C72 27 80 33 80 48C80 62 72 74 60 75.5C48 74 40 62 40 48Z"
            fill={`url(#skin-${uid})`}
          />

          {/* Subtle cheekbone shading */}
          <ellipse cx="47" cy="58" rx="4.5" ry="2.2" fill={cfg.skinShadow} opacity="0.45" />
          <ellipse cx="73" cy="58" rx="4.5" ry="2.2" fill={cfg.skinShadow} opacity="0.45" />

          {/* Brows */}
          <path d="M45 45.5C48 43.5 53 43.5 56 45.2" stroke={cfg.hair} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M64 45.2C67 43.5 72 43.5 75 45.5" stroke={cfg.hair} strokeWidth="2.2" strokeLinecap="round" />

          {/* Detailed Eyes with Iris + Catchlight */}
          <ellipse cx="51" cy="50.5" rx="3.8" ry="2.4" fill="#FFFFFF" />
          <circle cx="51" cy="50.5" r="2.1" fill="#1E293B" />
          <circle cx="51.7" cy="49.8" r="0.8" fill="#FFFFFF" />

          <ellipse cx="69" cy="50.5" rx="3.8" ry="2.4" fill="#FFFFFF" />
          <circle cx="69" cy="50.5" r="2.1" fill="#1E293B" />
          <circle cx="69.7" cy="49.8" r="0.8" fill="#FFFFFF" />

          {/* Sculpted Nose */}
          <path
            d="M60 48V58.5C60 59.8 61.8 60.4 63 59.4"
            stroke={cfg.skinShadow}
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Beard or Mustache */}
          {cfg.beard && (
            <path
              d="M42 57C43 69 50 77 60 77C70 77 77 69 78 57C75 63 69 65 60 65C51 65 45 63 42 57Z"
              fill={cfg.hair}
              opacity="0.92"
            />
          )}
          {cfg.mustache && !cfg.beard && (
            <path
              d="M49 61.5C52.5 59.2 57 59.5 60 61.5C63 59.5 67.5 59.2 71 61.5C68 64 63 63.6 60 62.6C57 63.6 52 64 49 61.5Z"
              fill={cfg.hair}
            />
          )}

          {/* Warm composed mouth */}
          <path
            d="M53.5 64.5C57.5 66.8 62.5 66.8 66.5 64.5"
            stroke="#8B4A38"
            strokeWidth="2.1"
            strokeLinecap="round"
          />

          {/* Sculpted Front Hair */}
          <path
            d="M38 48C37 32 45 22 60 22C75 22 83 32 82 48C79 39 73 35 66 34C61 37 54 38 47 36C42 38 39 42 38 48Z"
            fill={cfg.hair}
          />
          {cfg.hairStyle === 'wavy' && (
            <path
              d="M44 33C51 25 65 25 74 33C67 30 56 30 44 33Z"
              fill="#FFFFFF"
              opacity="0.14"
            />
          )}
          {cfg.cap && (
            <g>
              <path d="M37 38C38 23 47 17 60 17C73 17 82 23 83 38H37Z" fill={cfg.cap} />
              <path d="M35 37H88C91 37 92 41 86 41H36C34 41 34 37 35 37Z" fill={cfg.cap} stroke="#0F172A" strokeWidth="1" />
            </g>
          )}

          {/* Accessories */}
          {cfg.glasses && (
            <g stroke="#1E293B" strokeWidth="2.1">
              <rect x="44" y="46.5" width="13.5" height="9" rx="3" fill="#FFFFFF" fillOpacity="0.18" />
              <rect x="62.5" y="46.5" width="13.5" height="9" rx="3" fill="#FFFFFF" fillOpacity="0.18" />
              <line x1="57.5" y1="50.5" x2="62.5" y2="50.5" />
            </g>
          )}
          {cfg.roundGlasses && (
            <g stroke="#D4A135" strokeWidth="2">
              <circle cx="50.5" cy="50.5" r="6" fill="#FFFFFF" fillOpacity="0.16" />
              <circle cx="69.5" cy="50.5" r="6" fill="#FFFFFF" fillOpacity="0.16" />
              <line x1="56.5" y1="50.5" x2="63.5" y2="50.5" />
            </g>
          )}

          {cfg.headphones && (
            <g>
              <path d="M36 53C36 32 45 22 60 22C75 22 84 32 84 53" stroke="#18181B" strokeWidth="4.5" />
              <rect x="31.5" y="47" width="7.5" height="15" rx="3.5" fill="#18181B" stroke={cfg.trim} strokeWidth="1.2" />
              <rect x="81" y="47" width="7.5" height="15" rx="3.5" fill="#18181B" stroke={cfg.trim} strokeWidth="1.2" />
            </g>
          )}

          {cfg.crown && (
            <path
              d="M41 27L46 13L54 20L60 9L66 20L74 13L79 27H41Z"
              fill="#FACC15"
              stroke="#92400E"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          )}
        </svg>
      )}
    </div>
  );
}
