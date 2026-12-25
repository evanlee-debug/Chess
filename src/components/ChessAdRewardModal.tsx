import {useEffect, useRef, useState} from 'react';
import {CheckCircle2, ExternalLink, Loader2, PlayCircle, Sparkles, X} from 'lucide-react';
import {
  claimChessAdReward,
  DEFAULT_MONETIZATION_CONFIG,
  loadMonetizationConfig,
  startChessAdReward,
  type AiEntitlementState,
  type MonetizationConfig,
} from '../services/subscriptionService';

interface ChessAdRewardModalProps {
  open: boolean;
  onRewarded: (quota: AiEntitlementState) => void;
  onClose: () => void;
}

export function ChessAdRewardModal({
  open,
  onRewarded,
  onClose,
}: ChessAdRewardModalProps) {
  const [sponsor, setSponsor] = useState<MonetizationConfig>(DEFAULT_MONETIZATION_CONFIG);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [totalSeconds, setTotalSeconds] = useState(15);
  const [pausedHidden, setPausedHidden] = useState(false);
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setChallengeToken(null);
      setError('');
      setDone(false);
      setPausedHidden(false);
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setDone(false);

    Promise.all([loadMonetizationConfig(), startChessAdReward()])
      .then(([cfg, start]) => {
        if (cancelled) return;
        setSponsor(cfg);
        setChallengeToken(start.challengeToken);
        setTotalSeconds(start.minWatchSeconds);
        setSecondsLeft(start.minWatchSeconds);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to start chess reward ad.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  // Real active-tab countdown (pauses if user switches away)
  useEffect(() => {
    if (!open || !challengeToken || done || loading) return;

    const onVisibility = () => {
      setPausedHidden(document.visibilityState !== 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);
    setPausedHidden(document.visibilityState !== 'visible');

    timerRef.current = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [challengeToken, done, loading, open]);

  if (!open) return null;

  const progress =
    totalSeconds > 0
      ? Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))
      : 0;
  const readyToClaim = Boolean(challengeToken) && secondsLeft === 0 && !done;
  const hasSafeSponsorUrl = sponsor.sponsorUrl.startsWith('https://');

  const handleClaim = async () => {
    if (!challengeToken) return;
    setClaiming(true);
    setError('');
    try {
      const updated = await claimChessAdReward(challengeToken);
      setDone(true);
      onRewarded(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim bonus.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-label="Chess Sponsor Reward"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#D4A135]/45 bg-[#111722] shadow-2xl overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#243042] flex items-center justify-between gap-2 bg-[#161E2C]">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FACC15]">
            <PlayCircle className="w-4 h-4" />
            <span>Chess-Only Sponsor Reward</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reward ad"
            className="w-8 h-8 rounded-lg bg-[#21262D] hover:bg-[#30363D] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {loading ? (
            <div className="py-10 text-center space-y-2 text-xs text-[#9BA6B2]">
              <Loader2 className="w-6 h-6 animate-spin text-[#FACC15] mx-auto" />
              <div>Loading chess sponsor slot…</div>
            </div>
          ) : done ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#4ADE80] mx-auto" />
              <div className="font-display text-xl font-bold text-white">
                Bonus Unlocked!
              </div>
              <p className="text-xs text-[#CBD5E1]">
                You earned <strong>+2 AI review chats</strong>, <strong>+2,000 AI tokens</strong>, and <strong>+1 bonus video scene</strong> for the next 24 hours.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer"
              >
                Back to Analysis
              </button>
            </div>
          ) : error && !challengeToken ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#2A181A] border border-[#EF4444]/40 text-xs text-[#FCA5A5]">
                {error}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-[#21262D] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <>
              {/* Chess-Only Sponsor Card */}
              <div className="rounded-xl border border-[#2D3B50] bg-[#0B1018] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#FACC15]">
                  <span>SPONSORED · CHESS ONLY</span>
                  <span>{sponsor.sponsorName}</span>
                </div>
                <div className="font-display text-lg font-bold text-white leading-snug">
                  {sponsor.sponsorHeadline}
                </div>
                <p className="text-xs text-[#B8C5D6] leading-relaxed">
                  {sponsor.sponsorBody}
                </p>
                {hasSafeSponsorUrl && (
                  <a
                    href={sponsor.sponsorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D283A] hover:bg-[#27364E] border border-[#3B4E6B] text-xs font-bold text-[#93C5FD]"
                  >
                    {sponsor.sponsorCta || 'Visit Sponsor'}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {/* Active-Tab Timer Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#CBD5E1]">
                  <span>
                    {pausedHidden
                      ? 'Paused (keep this tab open)'
                      : secondsLeft > 0
                        ? `Reward unlocks in ${secondsLeft}s`
                        : 'Ready to claim!'}
                  </span>
                  <span className="font-mono text-[#4ADE80]">+2 chats · +1 video</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#1C2330] overflow-hidden">
                  <div
                    className="h-full bg-[#D4A135] transition-all duration-500"
                    style={{width: `${progress}%`}}
                  />
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-[#2A181A] border border-[#EF4444]/40 text-xs text-[#FCA5A5]">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={!readyToClaim || claiming}
                onClick={() => void handleClaim()}
                className="w-full min-h-[46px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:bg-[#21262D] disabled:text-[#6E7681] text-[#052E16] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                {claiming ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Claiming…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {readyToClaim
                      ? 'Claim +2 AI Chats & +1 Video Scene'
                      : `Keep Watching (${secondsLeft}s)`}
                  </>
                )}
              </button>

              <p className="text-[10px] text-[#8B949E] leading-relaxed text-center">
                Verified real-view timer (max 3 rewards per 24h). Automated/bot views are blocked.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
