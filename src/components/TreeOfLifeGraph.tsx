import {useMemo, useRef, useState} from 'react';
import {
  Check,
  Crown,
  Flame,
  GitBranch,
  Lock,
  Play,
  Shield,
  Sparkles,
  Swords,
  Target,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  TIER_LABELS,
  TREE_BRANCH_META,
  TREE_BRANCH_ORDER,
  TREE_CANVAS_HEIGHT,
  TREE_CANVAS_WIDTH,
  TREE_OF_LIFE_MAP,
  TREE_OF_LIFE_NODES,
  getTreeNodeStatus,
  type TreeBranchId,
  type TreeNodeDef,
} from '../catalog/skillTree';

interface TreeOfLifeGraphProps {
  completedNodeIds: Set<string>;
  activeNodeId: string | null;
  recommendedNodeIds: Set<string>;
  strictGating: boolean;
  onToggleStrictGating: () => void;
  onSelectNode: (node: TreeNodeDef) => void;
}

function getKindIcon(node: TreeNodeDef) {
  if (node.isCrown) return <Crown className="w-4 h-4" />;
  if (node.kind === 'gambit') return <Flame className="w-4 h-4" />;
  if (node.branch === 'mates') return <Swords className="w-4 h-4" />;
  if (node.branch === 'systems') return <Shield className="w-4 h-4" />;
  if (node.branch === 'endgames') return <GitBranch className="w-4 h-4" />;
  return <Target className="w-4 h-4" />;
}

function getKindBadge(kind: TreeNodeDef['kind']) {
  if (kind === 'gambit') return 'GAMBIT DRILL';
  if (kind === 'tactic') return 'PATTERN';
  return 'LESSON';
}

export function TreeOfLifeGraph({
  completedNodeIds,
  activeNodeId,
  recommendedNodeIds,
  strictGating,
  onToggleStrictGating,
  onSelectNode,
}: TreeOfLifeGraphProps) {
  const [branchFilter, setBranchFilter] = useState<'all' | TreeBranchId>('all');
  const [zoom, setZoom] = useState<number>(0.82);
  const [inspectedId, setInspectedId] = useState<string | null>(activeNodeId);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);

  const totalNodes = TREE_OF_LIFE_NODES.length;
  const completedCount = TREE_OF_LIFE_NODES.filter((n) => completedNodeIds.has(n.id)).length;
  const overallPct = totalNodes > 0 ? Math.round((completedCount / totalNodes) * 100) : 0;

  const crownNodes = useMemo(() => TREE_OF_LIFE_NODES.filter((n) => n.isCrown && n.tier > 0), []);
  const crownsEarned = crownNodes.filter((n) => completedNodeIds.has(n.id)).length;

  const nextUnlockedNode = useMemo(() => {
    const rec = TREE_OF_LIFE_NODES.find((n) => {
      const st = getTreeNodeStatus(n, completedNodeIds, activeNodeId, recommendedNodeIds, strictGating);
      return !st.done && st.unlocked && recommendedNodeIds.has(n.id);
    });
    if (rec) return rec;
    return (
      TREE_OF_LIFE_NODES.find((n) => {
        const st = getTreeNodeStatus(n, completedNodeIds, activeNodeId, recommendedNodeIds, strictGating);
        return !st.done && st.unlocked;
      }) ?? TREE_OF_LIFE_NODES[0]
    );
  }, [activeNodeId, completedNodeIds, recommendedNodeIds, strictGating]);

  const inspectedNode =
    (inspectedId ? TREE_OF_LIFE_MAP[inspectedId] : null) ??
    (activeNodeId ? TREE_OF_LIFE_MAP[activeNodeId] : null) ??
    nextUnlockedNode;

  const inspectedStatus = getTreeNodeStatus(
    inspectedNode,
    completedNodeIds,
    activeNodeId,
    recommendedNodeIds,
    strictGating,
  );
  const inspectedMeta = TREE_BRANCH_META[inspectedNode.branch];

  const handleJumpToNext = () => {
    setInspectedId(nextUnlockedNode.id);
    if (branchFilter !== 'all' && branchFilter !== nextUnlockedNode.branch) {
      setBranchFilter(nextUnlockedNode.branch);
    }
    if (scrollWrapRef.current && branchFilter === 'all') {
      const targetX = (nextUnlockedNode.x / 100) * TREE_CANVAS_WIDTH * zoom;
      const targetY = nextUnlockedNode.y * zoom;
      scrollWrapRef.current.scrollTo({
        left: Math.max(0, targetX - scrollWrapRef.current.clientWidth / 2),
        top: Math.max(0, targetY - scrollWrapRef.current.clientHeight / 2),
        behavior: 'smooth',
      });
    }
  };

  // Precompute branch completion counts
  const branchStats = useMemo(() => {
    const out: Record<TreeBranchId, {done: number; total: number}> = {
      core: {done: 0, total: 0},
      mates: {done: 0, total: 0},
      tactics: {done: 0, total: 0},
      gambits: {done: 0, total: 0},
      systems: {done: 0, total: 0},
      endgames: {done: 0, total: 0},
    };
    for (const n of TREE_OF_LIFE_NODES) {
      out[n.branch].total += 1;
      if (completedNodeIds.has(n.id)) out[n.branch].done += 1;
    }
    return out;
  }, [completedNodeIds]);

  // Build SVG connecting edges for the full Tree of Life DAG
  const edges = useMemo(() => {
    const list: Array<{
      id: string;
      from: TreeNodeDef;
      to: TreeNodeDef;
      state: 'completed' | 'unlocked' | 'locked';
      color: string;
    }> = [];
    for (const to of TREE_OF_LIFE_NODES) {
      for (const reqId of to.requires) {
        const from = TREE_OF_LIFE_MAP[reqId];
        if (!from) continue;
        const fromDone = completedNodeIds.has(from.id);
        const toDone = completedNodeIds.has(to.id);
        const toStatus = getTreeNodeStatus(
          to,
          completedNodeIds,
          activeNodeId,
          recommendedNodeIds,
          strictGating,
        );
        const state: 'completed' | 'unlocked' | 'locked' =
          fromDone && toDone
            ? 'completed'
            : fromDone || (!strictGating && toStatus.unlocked)
              ? 'unlocked'
              : 'locked';
        list.push({
          id: `${from.id}->${to.id}`,
          from,
          to,
          state,
          color: TREE_BRANCH_META[to.branch].accentColor,
        });
      }
    }
    return list;
  }, [activeNodeId, completedNodeIds, recommendedNodeIds, strictGating]);

  // Focused single-branch vertical tree (super clean on phones & tablets!)
  const focusedNodesByTier = useMemo(() => {
    if (branchFilter === 'all') return [];
    const subset = TREE_OF_LIFE_NODES.filter(
      (n) => n.branch === branchFilter || (branchFilter !== 'core' && n.branch === 'core'),
    );
    const tierNums = Array.from(new Set(subset.map((n) => n.tier))).sort((a, b) => a - b);
    return tierNums.map((tier) => ({
      tier,
      label: TIER_LABELS[tier] ?? `Tier ${tier}`,
      nodes: subset.filter((n) => n.tier === tier),
    }));
  }, [branchFilter]);

  return (
    <div className="rounded-2xl border border-[#2A323D] bg-[#0B0E14] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
      {/* Header Control Bar */}
      <div className="p-4 sm:p-5 border-b border-[#242B35] bg-gradient-to-b from-[#131820] to-[#0D1117] space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#FACC15]">
              <Sparkles className="w-3.5 h-3.5" />
              Tree of Life · {totalNodes} Playable Nodes
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#F0F3F6] leading-tight">
              Chess Mastery Skill Tree
            </h2>
            <p className="text-[11px] sm:text-xs text-[#9BA6B2]">
              Start at the Seed, finish each parent lesson to unlock the branches, gambit variations,
              and apex techniques below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-[#0D1117] border border-[#2A323D] text-[11px] font-mono flex items-center gap-2">
              <Crown className="w-3.5 h-3.5 text-[#FACC15]" />
              <span className="text-[#F0F3F6] font-bold tabular-nums">
                {crownsEarned}/{crownNodes.length}
              </span>
              <span className="text-[#8B949E]">Crowns</span>
            </div>
            <button
              type="button"
              onClick={onToggleStrictGating}
              className={`min-h-[34px] px-3 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                strictGating
                  ? 'bg-[#2A2210] border-[#D4A135]/70 text-[#FDE047]'
                  : 'bg-[#161B22] border-[#30363D] text-[#9BA6B2] hover:text-white'
              }`}
              title="Toggle whether parent nodes must be completed before unlocking children"
            >
              {strictGating ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {strictGating ? 'Locked Progression' : 'Free Browse'}
            </button>
            <button
              type="button"
              onClick={handleJumpToNext}
              className="min-h-[34px] px-3 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer touch-manipulation"
            >
              <Play className="w-3 h-3 fill-current" />
              Next Node
            </button>
          </div>
        </div>

        {/* Overall Progress Vein */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#9BA6B2]">
              {completedCount} of {totalNodes} nodes mastered across all branches
            </span>
            <span className="text-[#FACC15] font-bold tabular-nums">{overallPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#161B22] border border-[#242B35] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4A135] via-[#22C55E] to-[#38BDF8] transition-all duration-500"
              style={{width: `${Math.max(2, overallPct)}%`}}
            />
          </div>
        </div>

        {/* Branch Filter Bar + Zoom */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBranchFilter('all')}
              className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold border cursor-pointer touch-manipulation ${
                branchFilter === 'all'
                  ? 'bg-[#D4A135] border-[#FDE047] text-[#111318]'
                  : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:text-white'
              }`}
            >
              Full Tree
            </button>
            {TREE_BRANCH_ORDER.map((bId) => {
              const meta = TREE_BRANCH_META[bId];
              const st = branchStats[bId];
              const active = branchFilter === bId;
              return (
                <button
                  key={bId}
                  type="button"
                  onClick={() => setBranchFilter(bId)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                    active
                      ? 'bg-[#1D2430] text-[#F0F3F6]'
                      : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:text-white'
                  }`}
                  style={active ? {borderColor: meta.accentColor} : undefined}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{backgroundColor: meta.accentColor}}
                  />
                  <span>{meta.shortLabel}</span>
                  <span className="font-mono text-[10px] opacity-80 tabular-nums">
                    {st.done}/{st.total}
                  </span>
                </button>
              );
            })}
          </div>

          {branchFilter === 'all' && (
            <div className="hidden sm:flex items-center gap-1 bg-[#0D1117] border border-[#2A323D] rounded-lg p-0.5">
              <button
                type="button"
                aria-label="Zoom out skill tree"
                onClick={() => setZoom((z) => Math.max(0.56, Number((z - 0.12).toFixed(2))))}
                className="p-1.5 rounded text-[#9BA6B2] hover:text-white cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[10px] font-bold text-[#C9D1D9] px-1 tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in skill tree"
                onClick={() => setZoom((z) => Math.min(1.18, Number((z + 0.12).toFixed(2))))}
                className="p-1.5 rounded text-[#9BA6B2] hover:text-white cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Selected Node Inspector Strip — always right at the TOP so no scrolling needed! */}
      <div
        className="px-4 sm:px-5 py-3 border-b border-[#242B35] flex flex-wrap items-center justify-between gap-3"
        style={{
          background: `linear-gradient(90deg, ${inspectedMeta.glowRgba.replace('0.28', '0.12').replace('0.25', '0.10')} 0%, rgba(13,17,23,0.95) 55%)`,
        }}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 mt-0.5"
            style={{
              borderColor: inspectedStatus.done
                ? '#22C55E'
                : inspectedStatus.unlocked
                  ? inspectedMeta.accentColor
                  : '#30363D',
              color: inspectedStatus.done
                ? '#4ADE80'
                : inspectedStatus.unlocked
                  ? inspectedMeta.accentColor
                  : '#6E7681',
              backgroundColor: '#0D1117',
            }}
          >
            {inspectedStatus.done ? (
              <Check className="w-5 h-5 stroke-[3]" />
            ) : !inspectedStatus.unlocked ? (
              <Lock className="w-4 h-4" />
            ) : (
              getKindIcon(inspectedNode)
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wide">
              <span style={{color: inspectedMeta.accentColor}}>{inspectedMeta.label}</span>
              <span className="text-[#4B5563]">·</span>
              <span className="text-[#9BA6B2]">{TIER_LABELS[inspectedNode.tier]}</span>
              <span className="px-1.5 py-0.5 rounded bg-[#161B22] border border-[#2A323D] text-[#C9D1D9]">
                {getKindBadge(inspectedNode.kind)}
              </span>
              {inspectedNode.variationTag && (
                <span className="px-1.5 py-0.5 rounded bg-[#2A2210] text-[#FACC15]">
                  {inspectedNode.variationTag}
                </span>
              )}
            </div>
            <div className="font-display text-sm sm:text-base font-extrabold text-[#F0F3F6] leading-snug">
              {inspectedNode.title}
            </div>
            <div className="text-xs text-[#9BA6B2] leading-snug">
              {!inspectedStatus.unlocked ? (
                <span className="text-[#FBBF24] font-semibold">
                  Locked · Complete first: {inspectedStatus.missingTitles.join(', ')}
                </span>
              ) : (
                inspectedNode.subtitle
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={!inspectedStatus.unlocked}
          onClick={() => onSelectNode(inspectedNode)}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 touch-manipulation ${
            inspectedStatus.unlocked
              ? inspectedStatus.done
                ? 'bg-[#1D2E25] hover:bg-[#22C55E] border border-[#22C55E]/60 text-[#86EFAC] hover:text-[#052E16] cursor-pointer'
                : 'bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] cursor-pointer'
              : 'bg-[#161B22] border border-[#2A323D] text-[#6E7681] cursor-not-allowed'
          }`}
        >
          {!inspectedStatus.unlocked ? (
            <>
              <Lock className="w-3.5 h-3.5" />
              Locked
            </>
          ) : inspectedStatus.done ? (
            <>
              <Play className="w-3.5 h-3.5" />
              Replay Node
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              Start Node
            </>
          )}
        </button>
      </div>

      {/* MAIN TREE SURFACE */}
      {branchFilter === 'all' ? (
        <div
          ref={scrollWrapRef}
          className="relative overflow-x-auto overflow-y-auto max-h-[760px] touch-pan-x touch-pan-y select-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 42% at 50% 8%, rgba(212,161,53,0.16), transparent 65%), radial-gradient(circle at 12% 58%, rgba(248,113,113,0.08), transparent 36%), radial-gradient(circle at 34% 62%, rgba(250,204,21,0.08), transparent 36%), radial-gradient(circle at 61% 62%, rgba(34,197,94,0.09), transparent 38%), radial-gradient(circle at 83% 60%, rgba(56,189,248,0.08), transparent 34%), radial-gradient(circle at 93% 62%, rgba(167,139,250,0.08), transparent 30%), #070A0F',
          }}
        >
          <div
            className="relative mx-auto"
            style={{
              width: TREE_CANVAS_WIDTH * zoom,
              height: TREE_CANVAS_HEIGHT * zoom,
            }}
          >
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{
                width: TREE_CANVAS_WIDTH,
                height: TREE_CANVAS_HEIGHT,
                transform: `scale(${zoom})`,
              }}
            >
              {/* Subtle Tier Horizon Guides */}
              {[
                {y: 285, label: 'TIER 1 · CORE BRANCHES'},
                {y: 455, label: 'TIER 2 · VARIATIONS'},
                {y: 635, label: 'TIER 3 · ADVANCED LINES'},
                {y: 830, label: 'TIER 4 · MASTER APEX'},
              ].map((band) => (
                <div
                  key={band.label}
                  className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[#242B35]/60"
                  style={{top: band.y}}
                >
                  <span className="ml-3 -mt-2.5 inline-block px-2 py-0.5 rounded bg-[#070A0F] text-[9px] font-mono font-bold tracking-[0.16em] text-[#4B5563]">
                    {band.label}
                  </span>
                </div>
              ))}

              {/* Branch Domain Header Badges across the top of the fan-out */}
              {(['mates', 'tactics', 'gambits', 'systems', 'endgames'] as TreeBranchId[]).map(
                (bId) => {
                  const meta = TREE_BRANCH_META[bId];
                  const st = branchStats[bId];
                  return (
                    <button
                      key={bId}
                      type="button"
                      onClick={() => setBranchFilter(bId)}
                      className="absolute -translate-x-1/2 px-3 py-1 rounded-full bg-[#0D1117]/95 border text-[10px] font-mono font-extrabold uppercase tracking-wider cursor-pointer hover:scale-105 transition-transform whitespace-nowrap"
                      style={{
                        left: `${meta.anchorX}%`,
                        top: 296,
                        borderColor: `${meta.accentColor}88`,
                        color: meta.accentColor,
                        boxShadow: `0 0 22px ${meta.glowRgba}`,
                      }}
                    >
                      {meta.label} · {st.done}/{st.total}
                    </button>
                  );
                },
              )}

              {/* SVG Glowing Organic Branch Veins */}
              <svg
                width={TREE_CANVAS_WIDTH}
                height={TREE_CANVAS_HEIGHT}
                viewBox={`0 0 ${TREE_CANVAS_WIDTH} ${TREE_CANVAS_HEIGHT}`}
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <filter id="tol-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {edges.map((e) => {
                  const x1 = (e.from.x / 100) * TREE_CANVAS_WIDTH;
                  const y1 = e.from.y;
                  const x2 = (e.to.x / 100) * TREE_CANVAS_WIDTH;
                  const y2 = e.to.y;
                  const dy = Math.max(36, (y2 - y1) * 0.56);
                  const d = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;

                  if (e.state === 'completed') {
                    return (
                      <path
                        key={e.id}
                        d={d}
                        fill="none"
                        stroke={e.color}
                        strokeWidth={3.4}
                        strokeOpacity={0.92}
                        strokeLinecap="round"
                        filter="url(#tol-glow)"
                      />
                    );
                  }
                  if (e.state === 'unlocked') {
                    return (
                      <path
                        key={e.id}
                        d={d}
                        fill="none"
                        stroke={e.color}
                        strokeWidth={2.4}
                        strokeOpacity={0.55}
                        strokeLinecap="round"
                      />
                    );
                  }
                  return (
                    <path
                      key={e.id}
                      d={d}
                      fill="none"
                      stroke="#2B3442"
                      strokeWidth={1.8}
                      strokeDasharray="4 6"
                      strokeOpacity={0.75}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              {/* Grandmaster Apex Footer Label */}
              <div
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center px-5 py-2.5 rounded-2xl border border-[#D4A135]/40 bg-[#0D1117]/90"
                style={{top: 1110}}
              >
                <div className="inline-flex items-center gap-2 text-xs font-display font-extrabold text-[#FACC15]">
                  <Crown className="w-4 h-4" />
                  Tree of Life Apex · {crownsEarned}/{crownNodes.length} Master Crowns Earned
                </div>
              </div>

              {/* Interactive Skill Tree Nodes */}
              {TREE_OF_LIFE_NODES.map((node) => {
                const st = getTreeNodeStatus(
                  node,
                  completedNodeIds,
                  activeNodeId,
                  recommendedNodeIds,
                  strictGating,
                );
                const meta = TREE_BRANCH_META[node.branch];
                const isInspected = inspectedNode.id === node.id;
                const size = node.isCrown ? 58 : node.tier === 0 ? 54 : 46;

                return (
                  <div
                    key={node.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                    style={{
                      left: `${node.x}%`,
                      top: node.y,
                      width: 120,
                      zIndex: isInspected ? 20 : st.visual === 'active' ? 15 : 10,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedId(node.id);
                        if (st.unlocked && isInspected) {
                          onSelectNode(node);
                        }
                      }}
                      onDoubleClick={() => {
                        if (st.unlocked) onSelectNode(node);
                      }}
                      aria-label={`${node.title} (${st.visual})`}
                      className={`relative rounded-full border-2 flex items-center justify-center transition-all cursor-pointer touch-manipulation ${
                        isInspected ? 'scale-115 ring-4 ring-white/25' : 'hover:scale-110'
                      }`}
                      style={{
                        width: size,
                        height: size,
                        backgroundColor: st.done
                          ? '#0F271A'
                          : st.unlocked
                            ? '#141923'
                            : '#0B0E14',
                        borderColor: st.done
                          ? '#22C55E'
                          : st.visual === 'active'
                            ? '#FFFFFF'
                            : st.visual === 'recommended'
                              ? '#FACC15'
                              : st.unlocked
                                ? meta.accentColor
                                : '#2B3442',
                        color: st.done
                          ? '#4ADE80'
                          : st.unlocked
                            ? meta.accentColor
                            : '#525C6A',
                        boxShadow: st.done
                          ? '0 0 18px rgba(34,197,94,0.45)'
                          : st.visual === 'recommended' || st.visual === 'active'
                            ? `0 0 22px ${meta.glowRgba}`
                            : st.unlocked
                              ? `0 0 12px ${meta.glowRgba}`
                              : 'none',
                      }}
                    >
                      {st.done ? (
                        node.isCrown ? (
                          <Crown className="w-6 h-6" />
                        ) : (
                          <Check className="w-5 h-5 stroke-[3]" />
                        )
                      ) : !st.unlocked ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        getKindIcon(node)
                      )}

                      {!st.done && st.visual === 'recommended' && (
                        <span
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#FACC15] border-2 border-[#070A0F]"
                          title="Recommended next"
                        />
                      )}
                    </button>

                    <span
                      className={`mt-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold text-center leading-tight max-w-[116px] truncate ${
                        isInspected
                          ? 'bg-[#1D2430] text-white border border-white/25'
                          : st.done
                            ? 'bg-[#070A0F]/85 text-[#86EFAC]'
                            : st.unlocked
                              ? 'bg-[#070A0F]/85 text-[#E6EDF3]'
                              : 'bg-[#070A0F]/80 text-[#6E7681]'
                      }`}
                    >
                      {node.title}
                    </span>
                    {node.variationTag && st.unlocked && (
                      <span
                        className="text-[8px] font-mono font-bold uppercase tracking-wider mt-0.5 opacity-85"
                        style={{color: st.done ? '#4ADE80' : meta.accentColor}}
                      >
                        {node.variationTag}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Focused Single-Branch Tier View (Ideal for Phones & Deep Branch Focus) */
        <div className="p-4 sm:p-6 space-y-5 bg-[#070A0F]">
          {focusedNodesByTier.map((tierGroup, idx) => (
            <div key={tierGroup.tier} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#8B949E]">
                  {tierGroup.label}
                </span>
                <div className="h-px flex-1 bg-[#1E242D]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {tierGroup.nodes.map((node) => {
                  const st = getTreeNodeStatus(
                    node,
                    completedNodeIds,
                    activeNodeId,
                    recommendedNodeIds,
                    strictGating,
                  );
                  const meta = TREE_BRANCH_META[node.branch];
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        setInspectedId(node.id);
                        if (st.unlocked) onSelectNode(node);
                      }}
                      className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer touch-manipulation ${
                        st.done
                          ? 'bg-[#102218] border-[#22C55E]/70'
                          : st.unlocked
                            ? 'bg-[#131820] border-[#2A323D] hover:border-[#D4A135]'
                            : 'bg-[#0B0E14] border-[#1F242C] opacity-65'
                      }`}
                    >
                      <div
                        className="w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0"
                        style={{
                          borderColor: st.done
                            ? '#22C55E'
                            : st.unlocked
                              ? meta.accentColor
                              : '#2B3442',
                          color: st.done
                            ? '#4ADE80'
                            : st.unlocked
                              ? meta.accentColor
                              : '#6E7681',
                        }}
                      >
                        {st.done ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : !st.unlocked ? (
                          <Lock className="w-4 h-4" />
                        ) : (
                          getKindIcon(node)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#F0F3F6] truncate">
                            {node.title}
                          </span>
                          <span className="text-[9px] font-mono uppercase text-[#8B949E] shrink-0">
                            {getKindBadge(node.kind)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9BA6B2] line-clamp-1 mt-0.5">
                          {st.unlocked
                            ? node.subtitle
                            : `Requires: ${st.missingTitles.join(', ')}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {idx < focusedNodesByTier.length - 1 && (
                <div className="flex justify-center pt-1" aria-hidden="true">
                  <div className="w-[3px] h-5 rounded-full bg-gradient-to-b from-[#D4A135]/60 to-[#2A323D]" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Quick Hint Footer */}
      <div className="px-4 py-2.5 border-t border-[#1E242D] bg-[#0D1117] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#8B949E]">
        <span>Tap a node to inspect · Double-tap or click Start Node to drill it</span>
        <span>
          <span className="text-[#22C55E]">●</span> Mastered ·{' '}
          <span className="text-[#FACC15]">●</span> Next Unlocked ·{' '}
          <span className="text-[#6E7681]">●</span> Locked
        </span>
      </div>
    </div>
  );
}
