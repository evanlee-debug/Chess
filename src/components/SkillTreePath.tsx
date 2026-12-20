import {Check, CheckCircle2, Crown, Lock, Play, Sparkles} from 'lucide-react';
import type {ReactNode} from 'react';

export interface SkillTreeNode {
  id: string;
  title: string;
  subtitle?: string;
  meta?: string;
  status: 'completed' | 'active' | 'recommended' | 'unlocked' | 'locked';
  badge?: string;
  icon?: ReactNode;
  isMilestone?: boolean;
  progressDone?: number;
  progressTotal?: number;
  onClick: () => void;
  /** Optional individual puzzle/drill dots shown beneath the node when active/selected */
  subItems?: Array<{
    id: string;
    label: string;
    done: boolean;
    active?: boolean;
    onClick: () => void;
  }>;
}

export interface SkillTreeBranch {
  id: string;
  label: string;
  subtitle?: string;
  accentColor?: string;
  nodes: SkillTreeNode[];
}

export interface SkillTreeTier {
  id: string;
  /** Single centered trunk branch, OR 2 diverging left/right branches */
  kind: 'trunk' | 'split';
  title?: string;
  branches: SkillTreeBranch[];
}

interface SkillTreePathProps {
  rootTitle: string;
  rootSubtitle: string;
  doneCount: number;
  totalCount: number;
  tiers: SkillTreeTier[];
}

function getNodeColors(status: SkillTreeNode['status']) {
  switch (status) {
    case 'completed':
      return {
        card: 'bg-[#12241A] border-[#22C55E]/70 hover:border-[#4ADE80]',
        ring: 'bg-[#22C55E] border-[#86EFAC] text-[#052E16]',
        line: '#22C55E',
      };
    case 'active':
      return {
        card: 'bg-[#1B2E22] border-[#22C55E] ring-2 ring-[#22C55E]/40',
        ring: 'bg-[#D4A135] border-[#FEF08A] text-[#11151C] shadow-[0_0_0_4px_rgba(212,161,53,0.2)]',
        line: '#D4A135',
      };
    case 'recommended':
      return {
        card: 'bg-[#251E10] border-[#D4A135] hover:border-[#FACC15] shadow-[0_0_18px_rgba(212,161,53,0.12)]',
        ring: 'bg-[#D4A135] border-[#FDE047] text-[#11151C]',
        line: '#D4A135',
      };
    case 'locked':
      return {
        card: 'bg-[#0D1117]/75 border-[#21262D] opacity-60 cursor-not-allowed',
        ring: 'bg-[#161B22] border-[#2A323D] text-[#6E7681]',
        line: '#30363D',
      };
    default:
      return {
        card: 'bg-[#0D1117] border-[#2A323D] hover:border-[#D4A135]/70',
        ring: 'bg-[#161B22] border-[#3B434E] text-[#F0F3F6]',
        line: '#3B434E',
      };
  }
}

function NodeCard({node}: {node: SkillTreeNode}) {
  const colors = getNodeColors(node.status);
  const disabled = node.status === 'locked';
  const pct =
    node.progressTotal && node.progressTotal > 0
      ? Math.round(((node.progressDone ?? 0) / node.progressTotal) * 100)
      : null;

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={disabled}
        onClick={node.onClick}
        className={`w-full rounded-xl border p-3 text-left flex items-center gap-3 transition-all ${
          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
        } ${colors.card}`}
      >
        <div
          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 transition-transform ${colors.ring}`}
        >
          {node.status === 'completed' ? (
            node.isMilestone ? (
              <Crown className="w-5 h-5" />
            ) : (
              <Check className="w-5 h-5 stroke-[3]" />
            )
          ) : node.status === 'locked' ? (
            <Lock className="w-4 h-4" />
          ) : node.icon ? (
            node.icon
          ) : node.isMilestone ? (
            <Crown className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 ml-0.5" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-[13px] font-bold text-[#F0F3F6] truncate">
              {node.title}
            </span>
            {node.badge && (
              <span
                className={`text-[9px] font-mono font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0 ${
                  node.status === 'completed'
                    ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                    : 'bg-[#D4A135]/20 text-[#FACC15]'
                }`}
              >
                {node.badge}
              </span>
            )}
          </div>
          {node.subtitle && (
            <div className="text-[11px] text-[#9BA6B2] leading-snug line-clamp-1">
              {node.subtitle}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {node.meta && (
              <span className="text-[10px] font-mono text-[#8B949E] truncate">
                {node.meta}
              </span>
            )}
            {pct !== null && (
              <span
                className={`text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                  pct === 100 ? 'text-[#22C55E]' : 'text-[#FACC15]'
                }`}
              >
                {node.progressDone}/{node.progressTotal}
              </span>
            )}
          </div>
          {pct !== null && (
            <div className="w-full h-1 rounded-full bg-[#161B22] overflow-hidden mt-1">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  pct === 100 ? 'bg-[#22C55E]' : 'bg-[#D4A135]'
                }`}
                style={{width: `${pct}%`}}
              />
            </div>
          )}
        </div>
      </button>

      {node.subItems && node.subItems.length > 0 && (
        <div className="pl-5 flex flex-wrap gap-1.5">
          {node.subItems.map((sub, i) => (
            <button
              key={sub.id}
              type="button"
              title={sub.label}
              onClick={sub.onClick}
              className={`min-w-[28px] h-7 px-2 rounded-full border text-[10px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                sub.done
                  ? 'bg-[#1D2E25] border-[#22C55E]/70 text-[#86EFAC]'
                  : sub.active
                    ? 'bg-[#D4A135] border-[#FDE047] text-[#11151C]'
                    : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:border-[#D4A135]/70'
              }`}
            >
              {sub.done ? <CheckCircle2 className="w-3 h-3" /> : i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BranchColumn({branch}: {branch: SkillTreeBranch}) {
  const doneInBranch = branch.nodes.filter((n) => n.status === 'completed').length;
  const branchComplete = branch.nodes.length > 0 && doneInBranch === branch.nodes.length;

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 space-y-2.5 ${
        branchComplete
          ? 'bg-[#122019]/80 border-[#22C55E]/45'
          : 'bg-[#161B22]/90 border-[#2A323D]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#242B35]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: branchComplete
                  ? '#22C55E'
                  : branch.accentColor ?? '#D4A135',
              }}
            />
            <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#F0F3F6] truncate">
              {branch.label}
            </h3>
          </div>
          {branch.subtitle && (
            <p className="text-[10px] text-[#8B949E] mt-0.5 truncate">{branch.subtitle}</p>
          )}
        </div>
        <span
          className={`text-[10px] font-mono font-bold tabular-nums shrink-0 ${
            branchComplete ? 'text-[#22C55E]' : 'text-[#FACC15]'
          }`}
        >
          {doneInBranch}/{branch.nodes.length}
        </span>
      </div>

      {/* Vertical intra-branch path with curved/straight stem connectors */}
      <div className="relative">
        {branch.nodes.map((node, idx) => {
          const lineDone = node.status === 'completed';
          const nextDone = branch.nodes[idx + 1]?.status === 'completed';
          return (
            <div key={node.id} className="relative">
              <NodeCard node={node} />
              {idx < branch.nodes.length - 1 && (
                <div className="flex justify-center h-4" aria-hidden="true">
                  <div
                    className={`w-[3px] h-full rounded-full ${
                      lineDone || nextDone ? 'bg-[#22C55E]' : 'bg-[#2A323D]'
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Responsive branching visual path / skill tree with SVG curved connectors.
 * Collapses elegantly to a clean connected spine on narrow phones and fans out
 * into symmetrical left/right skill branches on tablets and PC.
 */
export function SkillTreePath({
  rootTitle,
  rootSubtitle,
  doneCount,
  totalCount,
  tiers,
}: SkillTreePathProps) {
  const overallPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="relative rounded-2xl border border-[#2A323D] bg-[#0D1117]/60 p-4 sm:p-6 overflow-hidden">
      {/* Subtle decorative radial tree glow */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[520px] h-[220px] opacity-25"
        style={{
          background:
            'radial-gradient(ellipse at top, rgba(212,161,53,0.45), rgba(34,197,94,0.12) 55%, transparent 75%)',
        }}
        aria-hidden="true"
      />

      {/* Root Crown Header Node */}
      <div className="relative flex flex-col items-center">
        <div className="w-full max-w-md rounded-2xl border border-[#D4A135]/60 bg-[#161B22] px-4 py-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.3)] flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#2A210D] border-2 border-[#D4A135] flex items-center justify-center shrink-0 text-[#FACC15]">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm sm:text-base font-extrabold text-[#F0F3F6] truncate">
                {rootTitle}
              </span>
              <span className="font-mono text-xs font-extrabold text-[#FACC15] tabular-nums shrink-0">
                {overallPct}%
              </span>
            </div>
            <div className="text-[11px] text-[#9BA6B2] truncate">{rootSubtitle}</div>
            <div className="w-full h-1.5 rounded-full bg-[#0D1117] overflow-hidden border border-[#242B35]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D4A135] to-[#22C55E] transition-all duration-500"
                style={{width: `${overallPct}%`}}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Connected Tiers & Branching Forks */}
      <div className="relative">
        {tiers.map((tier, tIdx) => {
          const allTierDone = tier.branches.every((b) =>
            b.nodes.every((n) => n.status === 'completed'),
          );
          const anyTierStarted = tier.branches.some((b) =>
            b.nodes.some((n) => n.status === 'completed' || n.status === 'active'),
          );
          const trunkColor = allTierDone
            ? '#22C55E'
            : anyTierStarted
              ? '#D4A135'
              : '#30363D';

          if (tier.kind === 'trunk') {
            return (
              <div key={tier.id} className="flex flex-col items-center">
                {/* Vertical trunk connector */}
                <div className="w-[3px] h-7 rounded-full" style={{backgroundColor: trunkColor}} aria-hidden="true" />
                <div className="w-full max-w-lg">
                  {tier.branches.map((branch) => (
                    <BranchColumn key={branch.id} branch={branch} />
                  ))}
                </div>
              </div>
            );
          }

          const leftDone =
            tier.branches[0]?.nodes.some((n) => n.status === 'completed' || n.status === 'active') ?? false;
          const rightDone =
            tier.branches[1]?.nodes.some((n) => n.status === 'completed' || n.status === 'active') ?? false;

          return (
            <div key={tier.id} className="flex flex-col items-center">
              {/* Mobile single vertical stem */}
              <div
                className="md:hidden w-[3px] h-6 rounded-full"
                style={{backgroundColor: trunkColor}}
                aria-hidden="true"
              />

              {/* Tablet/PC SVG diverging branch fork */}
              <svg
                viewBox="0 0 100 28"
                preserveAspectRatio="none"
                className="hidden md:block w-full h-9 overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M 50 0 C 50 16, 25 10, 25 28"
                  fill="none"
                  stroke={leftDone ? '#22C55E' : '#3B434E'}
                  strokeWidth="2.2"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                />
                <path
                  d="M 50 0 C 50 16, 75 10, 75 28"
                  fill="none"
                  stroke={rightDone ? '#22C55E' : '#3B434E'}
                  strokeWidth="2.2"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                />
                <circle cx="50" cy="4" r="2.2" fill={trunkColor} />
              </svg>

              {tier.title && (
                <div className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#8B949E] mb-2">
                  {tier.title}
                </div>
              )}

              <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3.5 md:gap-6 items-start">
                {tier.branches.map((branch) => (
                  <BranchColumn key={branch.id} branch={branch} />
                ))}
              </div>

              {/* Merge curved connectors back toward next tier on Tablet/PC */}
              {tIdx < tiers.length - 1 && (
                <svg
                  viewBox="0 0 100 24"
                  preserveAspectRatio="none"
                  className="hidden md:block w-full h-7 overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d="M 25 0 C 25 14, 50 8, 50 24"
                    fill="none"
                    stroke={
                      tier.branches[0]?.nodes.every((n) => n.status === 'completed')
                        ? '#22C55E'
                        : '#30363D'
                    }
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d="M 75 0 C 75 14, 50 8, 50 24"
                    fill="none"
                    stroke={
                      tier.branches[1]?.nodes.every((n) => n.status === 'completed')
                        ? '#22C55E'
                        : '#30363D'
                    }
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
