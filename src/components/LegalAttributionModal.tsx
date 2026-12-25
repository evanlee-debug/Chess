import {useEffect} from 'react';
import {createPortal} from 'react-dom';
import {ExternalLink, ShieldCheck, X} from 'lucide-react';
import {LEGAL_AND_ATTRIBUTION_SECTIONS} from '../catalog/readingLibrary';

interface LegalAttributionModalProps {
  onClose: () => void;
}

export function LegalAttributionModal({onClose}: LegalAttributionModalProps) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Legal, Copyright & Attribution Notices"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col bg-[#161B22] border border-[#2A323D] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#242B35] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#FACC15]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#F0F3F6]">
                Legal, Copyright & Attribution Center
              </h2>
              <p className="text-[11px] text-[#8B949E]">
                Licenses, credits, terms of use, privacy, and DMCA takedown procedure.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[#E6EDF3] cursor-pointer"
            aria-label="Close legal notices"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {LEGAL_AND_ATTRIBUTION_SECTIONS.map((sec) => (
            <section
              key={sec.id}
              className="rounded-xl bg-[#0D1117] border border-[#242B35] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#F0F3F6]">
                  {sec.heading}
                </h3>
                <span className="px-2 py-0.5 rounded bg-[#D4A135]/15 border border-[#D4A135]/40 text-[10px] font-mono font-bold text-[#FACC15]">
                  {sec.badge}
                </span>
              </div>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx} className="text-xs text-[#C9D1D9] leading-relaxed">
                  {p}
                </p>
              ))}
              {sec.links && sec.links.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {sec.links.map((lnk) => (
                    <a
                      key={lnk.url}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161B22] hover:bg-[#21262D] border border-[#2A323D] text-[11px] font-semibold text-[#FACC15]"
                    >
                      {lnk.label}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-[#242B35] bg-[#11151C] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
