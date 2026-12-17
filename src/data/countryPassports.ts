import type {BotProfile, ReligionId} from '../types/chess';
import {isBotVisibleForReligion} from '../utils/religionBrand';
import {PRESET_BOTS} from './bots';

export interface CountryPassportSummary {
  code: string;
  name: string;
  flag: string;
  botCount: number;
  featuredBot: BotProfile;
  bots: BotProfile[];
}

export function countryCodeToFlag(code?: string): string {
  if (!code || code.length !== 2) return '🌍';
  const upper = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌍';
  const base = 127397;
  return String.fromCodePoint(upper.charCodeAt(0) + base, upper.charCodeAt(1) + base);
}

export function buildCountryPassports(religion: ReligionId = 'secular'): CountryPassportSummary[] {
  const visibleBots = PRESET_BOTS.filter((b) => isBotVisibleForReligion(b, religion));
  const grouped = new Map<string, {name: string; bots: BotProfile[]}>();

  for (const bot of visibleBots) {
    if (!bot.countryCode || !bot.countryName) continue;
    const code = bot.countryCode.toUpperCase();
    const existing = grouped.get(code);
    if (existing) {
      existing.bots.push(bot);
    } else {
      grouped.set(code, {name: bot.countryName, bots: [bot]});
    }
  }

  const summaries: CountryPassportSummary[] = [];
  for (const [code, entry] of grouped.entries()) {
    const sorted = [...entry.bots].sort((a, b) => {
      const ea = a.elo === 'Infinity' ? 4000 : Number(a.elo) || 1200;
      const eb = b.elo === 'Infinity' ? 4000 : Number(b.elo) || 1200;
      return Math.abs(ea - 1200) - Math.abs(eb - 1200);
    });
    summaries.push({
      code,
      name: entry.name,
      flag: countryCodeToFlag(code),
      botCount: entry.bots.length,
      featuredBot: sorted[0],
      bots: sorted,
    });
  }

  return summaries.sort((a, b) => a.name.localeCompare(b.name));
}
