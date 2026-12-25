import {useCallback, useEffect, useState} from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Gift,
  Megaphone,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_MONETIZATION_CONFIG,
  deleteSubGrant,
  extendSubGrantDays,
  fetchBillingStatus,
  formatGrantExpiry,
  formatResetCountdown,
  formatUsd,
  grantCreatorPassFree,
  listAllSubGrants,
  loadMonetizationConfig,
  saveMonetizationConfig,
  setSubGrantActive,
  startStripeCashAppCheckout,
  type AiEntitlementState,
  type BillingStatus,
  type GrantDurationDays,
  type MonetizationConfig,
  type SubGrantItem,
} from '../services/subscriptionService';

interface CreatorPassPanelProps {
  entitlement: AiEntitlementState;
  userEmail: string | null;
  onRefreshEntitlement: () => void | Promise<void>;
  compact?: boolean;
}

const DURATION_OPTIONS: Array<{value: GrantDurationDays; label: string}> = [
  {value: 0, label: 'Lifetime Free'},
  {value: 7, label: '7 Days'},
  {value: 30, label: '30 Days'},
  {value: 90, label: '90 Days'},
  {value: 365, label: '1 Year'},
];

function buildCashAppPayUrl(cashtag: string, amountCents: number): string {
  const cleanTag = cashtag.trim().replace(/^\$+/, '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanTag) return '';
  const dollars = (Math.max(100, amountCents) / 100).toFixed(2);
  return `https://cash.app/$${cleanTag}/${dollars}`;
}

export function CreatorPassPanel({
  entitlement,
  userEmail,
  onRefreshEntitlement,
  compact = false,
}: CreatorPassPanelProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedCashtag, setCopiedCashtag] = useState(false);
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [storeConfig, setStoreConfig] = useState<MonetizationConfig>(DEFAULT_MONETIZATION_CONFIG);

  // User Cash App direct pay state
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutErr, setCheckoutErr] = useState<string | null>(null);
  const [selectedPlanDays, setSelectedPlanDays] = useState<0 | 30 | 365>(30);

  // Mod Panel tabs & state
  const [modTab, setModTab] = useState<'gifts' | 'setup'>('gifts');
  const [grants, setGrants] = useState<SubGrantItem[]>([]);
  const [loadingMod, setLoadingMod] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientLabel, setRecipientLabel] = useState('');
  const [durationDays, setDurationDays] = useState<GrantDurationDays>(0);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modError, setModError] = useState<string | null>(null);
  const [modSuccess, setModSuccess] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState<MonetizationConfig>(DEFAULT_MONETIZATION_CONFIG);
  const [savingConfig, setSavingConfig] = useState(false);

  const hasSub = entitlement.canMakeVideos;
  const effectiveCashtag = storeConfig.cashappTag || billing?.cashappFallbackTag || '';
  const priceCents = storeConfig.priceMonthlyCents || billing?.priceMonthlyCents || 399;
  const chatPct =
    entitlement.limitChats > 0
      ? Math.min(100, Math.round((entitlement.usedChats / entitlement.limitChats) * 100))
      : 0;
  const tokenPct =
    entitlement.limitTokens > 0
      ? Math.min(100, Math.round((entitlement.usedTokens / entitlement.limitTokens) * 100))
      : 0;

  useEffect(() => {
    let active = true;
    Promise.all([fetchBillingStatus(), loadMonetizationConfig()])
      .then(([b, c]) => {
        if (!active) return;
        setBilling(b);
        setStoreConfig(c);
        setConfigDraft(c);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadModData = useCallback(async () => {
    if (!entitlement.isMod) return;
    setLoadingMod(true);
    setModError(null);
    try {
      const [grantList, cfg] = await Promise.all([
        listAllSubGrants(),
        loadMonetizationConfig(),
      ]);
      setGrants(grantList);
      setStoreConfig(cfg);
      setConfigDraft(cfg);
    } catch (err) {
      setModError(err instanceof Error ? err.message : 'Unable to load mod dashboard.');
    } finally {
      setLoadingMod(false);
    }
  }, [entitlement.isMod]);

  useEffect(() => {
    if (entitlement.isMod) {
      void loadModData();
    }
  }, [entitlement.isMod, loadModData]);

  const handleCopyEmail = () => {
    if (!userEmail) return;
    navigator.clipboard?.writeText(userEmail).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const handleCopyCashtag = () => {
    if (!effectiveCashtag) return;
    navigator.clipboard?.writeText(effectiveCashtag).catch(() => {});
    setCopiedCashtag(true);
    window.setTimeout(() => setCopiedCashtag(false), 1800);
  };

  const handleStripeCheckout = async () => {
    setCheckoutBusy(true);
    setCheckoutErr(null);
    try {
      const url = await startStripeCashAppCheckout();
      window.location.assign(url);
    } catch (err) {
      setCheckoutErr(err instanceof Error ? err.message : 'Checkout unavailable.');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleGiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModError(null);
    setModSuccess(null);
    try {
      const created = await grantCreatorPassFree({
        recipientEmail,
        recipientLabel,
        durationDays,
        note,
      });
      setRecipientEmail('');
      setRecipientLabel('');
      setNote('');
      setModSuccess(
        `Gifted Creator Pass to ${created.recipientEmail} (${formatGrantExpiry(created.expiresAtMs)}).`,
      );
      await loadModData();
      void onRefreshEntitlement();
    } catch (err) {
      setModError(err instanceof Error ? err.message : 'Failed to gift Creator Pass.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setModError(null);
    setModSuccess(null);
    try {
      await saveMonetizationConfig(configDraft);
      setStoreConfig(configDraft);
      setModSuccess('Saved Cash App $cashtag & chess-only sponsor slot settings!');
    } catch (err) {
      setModError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleActive = async (g: SubGrantItem) => {
    setModError(null);
    try {
      await setSubGrantActive(g.id, !g.active);
      await loadModData();
    } catch (err) {
      setModError(err instanceof Error ? err.message : 'Failed to update gift status.');
    }
  };

  const handleExtend = async (g: SubGrantItem, days: GrantDurationDays) => {
    setModError(null);
    try {
      await extendSubGrantDays(g, days);
      await loadModData();
    } catch (err) {
      setModError(err instanceof Error ? err.message : 'Failed to extend gift.');
    }
  };

  const handleDelete = async (g: SubGrantItem) => {
    setModError(null);
    try {
      await deleteSubGrant(g.id);
      await loadModData();
    } catch (err) {
      setModError(err instanceof Error ? err.message : 'Failed to delete gift.');
    }
  };

  const selectedAmountCents =
    selectedPlanDays === 365 ? 2900 : selectedPlanDays === 0 ? 4900 : priceCents;
  const cashAppPayUrl = buildCashAppPayUrl(effectiveCashtag, selectedAmountCents);

  return (
    <div className="space-y-3">
      {/* Single Subscription Card: Creator Pass */}
      <div
        className={`rounded-xl border p-3.5 space-y-3 ${
          hasSub
            ? 'bg-[#171E16] border-[#22C55E]/45'
            : 'bg-[#0D1117] border-[#D4A135]/40'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Crown className={`w-4 h-4 shrink-0 ${hasSub ? 'text-[#4ADE80]' : 'text-[#FACC15]'}`} />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#F0F3F6] truncate">
                Creator Pass · {formatUsd(priceCents)}/mo
              </div>
              <div className="text-[11px] text-[#9BA6B2]">
                All bots, puzzles, learning & analysis stay 100% free!
              </div>
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
              entitlement.source === 'mod'
                ? 'bg-[#D4A135]/20 text-[#FACC15]'
                : entitlement.source === 'paid' || entitlement.source === 'gift'
                  ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                  : 'bg-[#21262D] text-[#9BA6B2]'
            }`}
          >
            {entitlement.source === 'mod'
              ? 'MOD ACTIVE'
              : entitlement.source === 'paid'
                ? 'SUBSCRIBED'
                : entitlement.source === 'gift'
                  ? 'GIFTED FREE'
                  : 'FREE TIER'}
          </span>
        </div>

        {/* 24-Hour AI Chat Quota Meter */}
        <div className="space-y-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#CBD5E1] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#FACC15]" />
                AI Wrong-Move Chats (24h)
              </span>
              <span className="font-mono font-bold text-[#F0F3F6] tabular-nums">
                {entitlement.usedChats} / {entitlement.limitChats}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#1C2330] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  chatPct >= 100 ? 'bg-[#EF4444]' : hasSub ? 'bg-[#22C55E]' : 'bg-[#D4A135]'
                }`}
                style={{width: `${chatPct}%`}}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#8B949E]">
            <span>
              Tokens: {entitlement.usedTokens.toLocaleString()}/{entitlement.limitTokens.toLocaleString()} ({tokenPct}%)
            </span>
            <span>Resets in {formatResetCountdown(entitlement.resetsAtMs)}</span>
          </div>
        </div>

        {/* Free vs Creator Pass Comparison */}
        {!compact && (
          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
            <div className="rounded-lg bg-[#111722] border border-[#242B35] p-2">
              <div className="font-bold text-[#9BA6B2] mb-0.5">Free (Always)</div>
              <div className="text-[#CBD5E1]">
                All 197 bots, puzzles, learning, analysis & arrows, 8 AI chats/24h (+2/ad)
              </div>
            </div>
            <div className="rounded-lg bg-[#111C16] border border-[#22C55E]/35 p-2">
              <div className="font-bold text-[#4ADE80] mb-0.5">Creator Pass</div>
              <div className="text-[#E2F5E8]">
                32 AI chats/24h, full 3D review videos, dual AI voice, ad-free & flair
              </div>
            </div>
          </div>
        )}

        {/* Payment Options (Stripe Cash App Pay OR Direct Cash App Redirect) */}
        {!hasSub && (
          <div className="rounded-lg bg-[#161B22] border border-[#2A323D] p-3 space-y-2.5">
            {billing?.stripeConfigured && (
              <button
                type="button"
                disabled={checkoutBusy}
                onClick={() => void handleStripeCheckout()}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#00D632] hover:bg-[#00BD2B] disabled:opacity-50 text-[#04240B] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {checkoutBusy
                  ? 'Opening Cash App Pay…'
                  : `Pay ${formatUsd(priceCents)}/mo · Cash App Pay / Card`}
              </button>
            )}

            {cashAppPayUrl ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1 bg-[#0D1117] p-1 rounded-lg border border-[#2A323D]">
                  {[
                    {days: 30 as const, label: '30 Days', cents: priceCents},
                    {days: 365 as const, label: '1 Year', cents: 2900},
                    {days: 0 as const, label: 'Lifetime', cents: 4900},
                  ].map((opt) => (
                    <button
                      key={opt.days}
                      type="button"
                      onClick={() => setSelectedPlanDays(opt.days)}
                      className={`py-1.5 px-1 rounded text-[10px] font-bold cursor-pointer ${
                        selectedPlanDays === opt.days
                          ? 'bg-[#21262D] text-[#4ADE80]'
                          : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
                      }`}
                    >
                      {opt.label} · {formatUsd(opt.cents)}
                    </button>
                  ))}
                </div>

                <a
                  href={cashAppPayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#00D632] hover:bg-[#00BD2B] text-[#04240B] text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <span>Pay {formatUsd(selectedAmountCents)} on Cash App</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <div className="flex items-center justify-between gap-2 text-[10px] text-[#9BA6B2]">
                  <span>
                    Opens <strong className="font-mono text-[#4ADE80]">{effectiveCashtag}</strong> directly in Cash App.
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCashtag}
                    className="px-2 py-0.5 rounded bg-[#21262D] hover:bg-[#30363D] text-[10px] font-bold text-[#E2E8F0] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedCashtag ? <Check className="w-3 h-3 text-[#4ADE80]" /> : <Copy className="w-3 h-3" />}
                    {copiedCashtag ? 'Copied' : 'Copy $tag'}
                  </button>
                </div>

                <div className="rounded-md bg-[#0D1117] border border-[#242B35] p-2 space-y-1.5">
                  <p className="text-[10px] text-[#CBD5E1] leading-relaxed">
                    Put your sign-in email in the Cash App payment note so the moderator can verify the real receipt in Cash App and unlock your account.
                  </p>
                  {userEmail && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={userEmail}
                        aria-label="Your sign-in email"
                        className="flex-1 min-w-0 px-2 py-1 rounded bg-[#161B22] border border-[#2A323D] text-[10px] font-mono text-[#E2E8F0]"
                      />
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="px-2 py-1 rounded bg-[#21262D] hover:bg-[#30363D] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedEmail ? <Check className="w-3 h-3 text-[#4ADE80]" /> : <Copy className="w-3 h-3" />}
                        {copiedEmail ? 'Copied' : 'Copy Email'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              !billing?.stripeConfigured && (
                <div className="space-y-2 text-[11px] text-[#CBD5E1]">
                  <p>
                    Cash App isn&apos;t connected yet. Once the moderator adds their $cashtag in Settings, the <strong>Pay on Cash App</strong> button appears right here.
                  </p>
                  {userEmail && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={userEmail}
                        aria-label="Your sign-in email"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#0D1117] border border-[#2A323D] text-[11px] font-mono text-[#E2E8F0]"
                      />
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="px-2.5 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedEmail ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedEmail ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            {checkoutErr && (
              <div className="p-2 rounded bg-[#2A181A] border border-[#EF4444]/40 text-[11px] text-[#FCA5A5]">
                {checkoutErr}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Moderator Control Center (Strictly verified mod email only) */}
      {entitlement.isMod && (
        <div className="rounded-xl border border-[#D4A135]/50 bg-[#14110B] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
              <Shield className="w-4 h-4 shrink-0" />
              <span>Mod Control Center</span>
            </div>
            <button
              type="button"
              onClick={() => void loadModData()}
              disabled={loadingMod}
              className="px-2 py-1 rounded-md bg-[#241E12] hover:bg-[#342B18] border border-[#D4A135]/35 text-[10px] font-bold text-[#FDE68A] inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loadingMod ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-[#0B0D12] p-1 rounded-lg border border-[#3A301B]">
            <button
              type="button"
              onClick={() => setModTab('gifts')}
              className={`py-1.5 rounded text-[10px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 ${
                modTab === 'gifts' ? 'bg-[#D4A135] text-[#141005]' : 'text-[#D6C7A3]'
              }`}
            >
              <Gift className="w-3 h-3" />
              Gifts &amp; Unlocks ({grants.length})
            </button>
            <button
              type="button"
              onClick={() => setModTab('setup')}
              className={`py-1.5 rounded text-[10px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 ${
                modTab === 'setup' ? 'bg-[#D4A135] text-[#141005]' : 'text-[#D6C7A3]'
              }`}
            >
              <Megaphone className="w-3 h-3" />
              Pay &amp; Ads
            </button>
          </div>

          {modError && (
            <div className="p-2 rounded-lg bg-[#2A181A] border border-[#EF4444]/40 text-[11px] text-[#FCA5A5]">
              {modError}
            </div>
          )}
          {modSuccess && (
            <div className="p-2 rounded-lg bg-[#112419] border border-[#22C55E]/40 text-[11px] text-[#86EFAC]">
              {modSuccess}
            </div>
          )}

          {modTab === 'gifts' && (
            <div className="space-y-3">
              <form onSubmit={(e) => void handleGiftSubmit(e)} className="space-y-2">
                <input
                  type="email"
                  required
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="Player's Google email (e.g. friend@gmail.com)"
                  maxLength={160}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs text-[#F0F3F6]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={recipientLabel}
                    onChange={(e) => setRecipientLabel(e.target.value)}
                    placeholder="Friend name / tag"
                    maxLength={48}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs text-[#F0F3F6]"
                  />
                  <select
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value) as GrantDurationDays)}
                    aria-label="Gift duration"
                    className="px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs text-[#F0F3F6]"
                  >
                    {DURATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note (e.g. Church friend gift)"
                  maxLength={140}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs text-[#F0F3F6]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#D4A135] hover:bg-[#EAB308] disabled:opacity-50 text-[#141005] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  {submitting ? 'Gifting...' : 'Gift Creator Pass Free'}
                </button>
              </form>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                {grants.length === 0 ? (
                  <p className="text-[11px] text-[#9E937B]">No gifted accounts yet.</p>
                ) : (
                  grants.map((g) => {
                    const expired = g.expiresAtMs > 0 && g.expiresAtMs <= Date.now();
                    return (
                      <div
                        key={g.id}
                        className="rounded-lg bg-[#0D1117] border border-[#2A323D] p-2.5 space-y-1.5 text-[11px]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-[#F0F3F6] truncate">
                              {g.recipientLabel || g.recipientEmail}
                            </div>
                            <div className="font-mono text-[10px] text-[#8B949E] truncate">
                              {g.recipientEmail}
                            </div>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 ${
                              g.active && !expired
                                ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                                : 'bg-[#7F1D1D]/40 text-[#FCA5A5]'
                            }`}
                          >
                            {expired ? 'EXPIRED' : g.active ? 'ACTIVE' : 'PAUSED'}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#9BA6B2] flex items-center justify-between gap-2">
                          <span>{formatGrantExpiry(g.expiresAtMs)}</span>
                          {g.note && <span className="truncate italic">{g.note}</span>}
                        </div>
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(g)}
                            className="px-2 py-1 rounded bg-[#21262D] hover:bg-[#30363D] text-[10px] font-bold text-[#E2E8F0] inline-flex items-center gap-1 cursor-pointer"
                          >
                            {g.active ? (
                              <>
                                <Pause className="w-2.5 h-2.5" />
                                Pause
                              </>
                            ) : (
                              <>
                                <Play className="w-2.5 h-2.5 text-[#4ADE80]" />
                                Restore
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExtend(g, 30)}
                            className="px-2 py-1 rounded bg-[#1B2B21] hover:bg-[#233A2C] text-[10px] font-bold text-[#86EFAC] cursor-pointer"
                          >
                            +30d
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExtend(g, 0)}
                            className="px-2 py-1 rounded bg-[#241E12] hover:bg-[#342B18] text-[10px] font-bold text-[#FACC15] cursor-pointer"
                          >
                            Lifetime
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(g)}
                            aria-label={`Remove gift for ${g.recipientEmail}`}
                            className="ml-auto p-1 rounded bg-[#2A181A] hover:bg-[#3D2024] text-[#FCA5A5] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {modTab === 'setup' && (
            <form onSubmit={(e) => void handleSaveConfig(e)} className="space-y-2.5 text-xs">
              <div className="rounded-lg bg-[#0B0D12] border border-[#3A301B] p-2.5 text-[10px] text-[#D6C7A3] space-y-1">
                <div>
                  Stripe Cash App Pay:{' '}
                  <strong className={billing?.stripeConfigured ? 'text-[#4ADE80]' : 'text-[#FACC15]'}>
                    {billing?.stripeConfigured ? 'Connected' : 'Add STRIPE_SECRET_KEY in Secrets'}
                  </strong>
                </div>
                <div>
                  Stripe Webhook:{' '}
                  <strong className={billing?.webhookConfigured ? 'text-[#4ADE80]' : 'text-[#FACC15]'}>
                    {billing?.webhookConfigured ? 'Connected' : 'Add STRIPE_WEBHOOK_SECRET in Secrets'}
                  </strong>
                </div>
                <div>
                  AdSense ID:{' '}
                  <strong className={billing?.adsenseClientId ? 'text-[#4ADE80]' : 'text-[#FACC15]'}>
                    {billing?.adsenseClientId ? 'Connected' : 'Using Chess-Only Sponsor Slot'}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={configDraft.cashappTag}
                  onChange={(e) => setConfigDraft((p) => ({...p, cashappTag: e.target.value}))}
                  placeholder="Your $cashtag"
                  maxLength={32}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs font-mono text-[#F0F3F6]"
                />
                <input
                  type="number"
                  min={1}
                  max={99}
                  step={0.01}
                  value={(configDraft.priceMonthlyCents / 100).toFixed(2)}
                  onChange={(e) =>
                    setConfigDraft((p) => ({
                      ...p,
                      priceMonthlyCents: Math.max(100, Math.min(9900, Math.round(Number(e.target.value || 3.99) * 100))),
                    }))
                  }
                  aria-label="Monthly price in USD"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs font-mono text-[#F0F3F6]"
                />
              </div>

              <div className="pt-1 border-t border-[#2E2616] text-[10px] font-bold text-[#FDE68A]">
                Chess-Only Rewarded Sponsor Slot (15s View)
              </div>
              <input
                type="text"
                value={configDraft.sponsorName}
                onChange={(e) => setConfigDraft((p) => ({...p, sponsorName: e.target.value}))}
                placeholder="Sponsor name (e.g. House of Staunton)"
                maxLength={64}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs text-[#F0F3F6]"
              />
              <input
                type="text"
                value={configDraft.sponsorHeadline}
                onChange={(e) => setConfigDraft((p) => ({...p, sponsorHeadline: e.target.value}))}
                placeholder="Headline"
                maxLength={100}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs text-[#F0F3F6]"
              />
              <textarea
                rows={2}
                value={configDraft.sponsorBody}
                onChange={(e) => setConfigDraft((p) => ({...p, sponsorBody: e.target.value}))}
                placeholder="Short chess sponsor description..."
                maxLength={240}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs text-[#F0F3F6]"
              />
              <input
                type="url"
                value={configDraft.sponsorUrl}
                onChange={(e) => setConfigDraft((p) => ({...p, sponsorUrl: e.target.value}))}
                placeholder="https:// sponsor or chess affiliate link"
                maxLength={300}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-[#3A301B] text-xs font-mono text-[#F0F3F6]"
              />
              <button
                type="submit"
                disabled={savingConfig}
                className="w-full min-h-[38px] rounded-lg bg-[#D4A135] hover:bg-[#EAB308] text-[#141005] text-xs font-extrabold cursor-pointer"
              >
                {savingConfig ? 'Saving…' : 'Save Cash App & Sponsor Settings'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
