import {useState} from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  Smartphone,
  X,
} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';
import type {ReligionId} from '../types/chess';
import {getReligionBrand} from '../utils/religionBrand';

export function PWAInstallButton({
  compact = false,
  religion = 'secular',
}: {
  compact?: boolean;
  religion?: ReligionId;
}) {
  const brand = getReligionBrand(religion);
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isInIframe,
    isAIStudioPreview,
    currentOrigin,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Never show iPhone/iPad "Share -> Add to Home Screen" prompts, and hide when already running as a standalone app
  if (isInstalled || isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentOrigin || window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const buttonLabel = isInstallable
    ? 'Install App'
    : isInIframe
      ? 'Open as Own App'
      : isAndroid
        ? 'Get Android App'
        : 'Install Desktop App';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#2A2210] hover:bg-[#3B3016] border border-[#D4A135]/70 text-[11px] font-bold text-[#FACC15] whitespace-nowrap cursor-pointer'
            : 'w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#2A2210] hover:bg-[#3B3016] border border-[#D4A135]/70 text-xs font-bold text-[#FACC15] transition-colors cursor-pointer'
        }
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : isAndroid ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#161B22] border border-[#30363D] p-5 space-y-4 shadow-2xl text-[#EEF2F6]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#FACC15]">
                <Globe className="w-5 h-5" />
                <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                  Run {brand.appName} as Its Own Website & App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] cursor-pointer"
                aria-label="Close standalone app guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && currentOrigin && (
              <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#2A323D] space-y-2.5">
                <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-[#22C55E]" />
                  1. Open Outside This Google Frame
                </div>
                <p className="text-[11px] text-[#9BA6B2] leading-relaxed">
                  Open {brand.appName} in its own full browser tab first so Chrome or Android can install it directly as an app.
                </p>
                <div className="flex gap-2">
                  <a
                    href={currentOrigin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Own Tab
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy URL
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#2A323D] space-y-2">
              <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                {isAndroid ? (
                  <Smartphone className="w-3.5 h-3.5 text-[#FACC15]" />
                ) : (
                  <Laptop className="w-3.5 h-3.5 text-[#FACC15]" />
                )}
                {isInIframe ? '2. Install as a Standalone App' : 'Install as a Standalone App'}
              </div>
              {isAndroid ? (
                <ol className="space-y-1 text-[11px] text-[#C9D1D9] list-decimal pl-4">
                  <li>Open your browser menu (<strong>⋮</strong> in the top corner).</li>
                  <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>{brand.appName} launches full-screen as its own Android app.</li>
                </ol>
              ) : (
                <ol className="space-y-1 text-[11px] text-[#C9D1D9] list-decimal pl-4">
                  <li>In Chrome or Edge, click the <strong>Install</strong> icon in the right side of the address bar (or menu <strong>⋮ → Cast, save, and share → Install {brand.appName}</strong>).</li>
                  <li>{brand.appName} opens in its own standalone window with its own icon.</li>
                </ol>
              )}
            </div>

            {isAIStudioPreview && (
              <div className="p-3.5 rounded-xl bg-[#18150D] border border-[#D4A135]/40 space-y-1.5">
                <div className="text-xs font-bold text-[#FACC15]">
                  Want a Permanent Public Link Outside Google?
                </div>
                <p className="text-[11px] text-[#D6D3C9] leading-relaxed">
                  AI Studio preview links are always hosted inside Google. To give friends a clean public link like <span className="font-mono text-[#FACC15]">chesseon.onrender.com</span> with zero Google sign-in: export or push this project to GitHub and deploy on <strong>Render.com</strong> (free plan is already configured in <span className="font-mono">render.yaml</span>).
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-bold text-[#EEF2F6] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Offline Mode — Cached chessboards active
    </div>
  );
}
