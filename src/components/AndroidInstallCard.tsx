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
  const [guideTab, setGuideTab] = useState<'iphone' | 'android' | 'desktop'>(
    isIOS ? 'iphone' : isAndroid ? 'android' : 'iphone',
  );

  // Hide only when already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable && !isIOS) {
      const accepted = await install();
      if (accepted) return;
    }
    setGuideTab(isIOS ? 'iphone' : isAndroid ? 'android' : 'iphone');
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

  const buttonLabel = isInstallable && !isIOS
    ? 'Install App'
    : isIOS
      ? 'Add to iPhone'
      : isAndroid
        ? 'Get Android App'
        : 'Install on Phone / PC';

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
        {isInstallable && !isIOS ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#161B22] border border-[#30363D] p-5 space-y-4 shadow-2xl text-[#EEF2F6]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#FACC15]">
                <Smartphone className="w-5 h-5 shrink-0" />
                <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                  Get {brand.appName} on Your Phone
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] cursor-pointer"
                aria-label="Close app install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && currentOrigin && (
              <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#2A323D] space-y-2.5">
                <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-[#22C55E]" />
                  First: Open Outside This Frame
                </div>
                <p className="text-[11px] text-[#9BA6B2] leading-relaxed">
                  Copy this link or open it in Safari (iPhone) or Chrome (Android) so you can add {brand.appName} straight to your Home Screen.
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
                        Copy Link
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Platform Switcher */}
            <div className="grid grid-cols-3 gap-1 bg-[#0D1117] p-1 rounded-xl border border-[#2A323D]">
              <button
                type="button"
                onClick={() => setGuideTab('iphone')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  guideTab === 'iphone'
                    ? 'bg-[#D4A135] text-[#141005]'
                    : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
                }`}
              >
                iPhone
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('android')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  guideTab === 'android'
                    ? 'bg-[#D4A135] text-[#141005]'
                    : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
                }`}
              >
                Android
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('desktop')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  guideTab === 'desktop'
                    ? 'bg-[#D4A135] text-[#141005]'
                    : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
                }`}
              >
                Computer
              </button>
            </div>

            {guideTab === 'iphone' && (
              <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#2A323D] space-y-2">
                <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#FACC15]" />
                  iPhone / iPad (Safari)
                </div>
                <ol className="space-y-1.5 text-[11px] text-[#C9D1D9] list-decimal pl-4 leading-relaxed">
                  <li>Open this {brand.appName} link in <strong>Safari</strong> (not inside another app).</li>
                  <li>Tap the <strong>Share</strong> button (the square with the arrow pointing up at the bottom of Safari).</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> in the top-right corner — {brand.appName} now sits on your Home Screen like a real app!</li>
                </ol>
              </div>
            )}

            {guideTab === 'android' && (
              <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#2A323D] space-y-2">
                <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#4ADE80]" />
                  Android (Chrome)
                </div>
                <ol className="space-y-1.5 text-[11px] text-[#C9D1D9] list-decimal pl-4 leading-relaxed">
                  <li>Open this {brand.appName} link in <strong>Chrome</strong>.</li>
                  <li>Tap the menu (<strong>⋮</strong>) in the top-right corner.</li>
                  <li>Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>).</li>
                  <li>Confirm <strong>Install</strong> — {brand.appName} opens full-screen with its own app icon!</li>
                </ol>
              </div>
            )}

            {guideTab === 'desktop' && (
              <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#2A323D] space-y-2">
                <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-[#FACC15]" />
                  Computer (Chrome or Edge)
                </div>
                <ol className="space-y-1.5 text-[11px] text-[#C9D1D9] list-decimal pl-4 leading-relaxed">
                  <li>Open {brand.appName} in Chrome or Edge.</li>
                  <li>Click the <strong>Install</strong> icon on the right side of the address bar (or menu <strong>⋮ → Cast, save, and share → Install {brand.appName}</strong>).</li>
                  <li>{brand.appName} opens in its own standalone window with its own icon.</li>
                </ol>
              </div>
            )}

            {isAIStudioPreview && (
              <div className="p-3 rounded-xl bg-[#18150D] border border-[#D4A135]/40 space-y-1">
                <div className="text-[11px] font-bold text-[#FACC15] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  Tip: Use your public link for friends
                </div>
                <p className="text-[11px] text-[#D6D3C9] leading-relaxed">
                  Sync to GitHub and host on Render.com (or share your public app URL) so friends can install it straight onto their iPhone or Android without opening AI Studio.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-bold text-[#EEF2F6] cursor-pointer"
            >
              Done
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
