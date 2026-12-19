import {
  Award,
  BookOpen,
  Compass,
  Crown,
  Eye,
  Flame,
  Globe,
  Rocket,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENT_MAP,
  type AchievementDefinition,
  type AchievementIconKey,
  type AchievementTier,
} from '../catalog/achievements';

export function AchievementGlyph({
  iconKey,
  className = 'w-3.5 h-3.5',
}: {
  iconKey: AchievementIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'zap':
      return <Zap className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'swords':
      return <Swords className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'rocket':
      return <Rocket className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'compass':
      return <Compass className={className} />;
    default:
      return <Award className={className} />;
  }
}

export function getTierBadgeStyle(tier: AchievementTier): string {
  switch (tier) {
    case 'diamond':
      return 'bg-[#10263A] border-[#38BDF8]/65 text-[#7DD3FC]';
    case 'gold':
      return 'bg-[#2A210D] border-[#D4A135]/70 text-[#FACC15]';
    case 'silver':
      return 'bg-[#1E242E] border-[#94A3B8]/55 text-[#E2E8F0]';
    default:
      return 'bg-[#271B12] border-[#CD7F32]/60 text-[#FDBA74]';
  }
}

interface EquippedBadgeTagProps {
  badgeId?: string | null;
  compact?: boolean;
}

export function EquippedBadgeTag({badgeId, compact = false}: EquippedBadgeTagProps) {
  if (!badgeId) return null;
  const def: AchievementDefinition | undefined = ACHIEVEMENT_MAP[badgeId];
  if (!def) return null;

  return (
    <span
      title={`${def.title}: ${def.description}`}
      className={`inline-flex items-center gap-1 rounded border font-bold tracking-tight whitespace-nowrap shrink-0 ${getTierBadgeStyle(
        def.tier,
      )} ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'}`}
    >
      <AchievementGlyph iconKey={def.icon} className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      <span>{def.badgeLabel}</span>
    </span>
  );
}
