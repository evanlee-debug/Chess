import {useEffect, useState} from 'react';
import {BookOpen, RefreshCw} from 'lucide-react';
import {getRandomChurchQuote, type ChurchQuote} from '../catalog/churchQuotes';
import type {ReligionId} from '../types/chess';
import {getReligionBrand} from '../utils/religionBrand';

interface ChurchQuoteCardProps {
  outcome: 'win' | 'loss' | 'draw';
  religion?: ReligionId;
}

export function ChurchQuoteCard({outcome, religion = 'secular'}: ChurchQuoteCardProps) {
  const [quote, setQuote] = useState<ChurchQuote>(() =>
    getRandomChurchQuote(outcome, religion),
  );

  useEffect(() => {
    setQuote(getRandomChurchQuote(outcome, religion));
  }, [outcome, religion]);

  const brand = getReligionBrand(religion);

  const styles =
    outcome === 'win'
      ? 'bg-[#12261C] border-[#22C55E]/40 text-[#DCFCE7]'
      : outcome === 'loss'
        ? 'bg-[#1E1B2E] border-[#8B5CF6]/40 text-[#EDE9FE]'
        : 'bg-[#1E242E] border-[#60A5FA]/40 text-[#DBEAFE]';

  const label =
    outcome === 'win'
      ? brand.quoteLabelWin
      : outcome === 'loss'
        ? brand.quoteLabelLoss
        : brand.quoteLabelDraw;

  return (
    <div className={`rounded-lg border p-3.5 space-y-2 ${styles}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wide opacity-90">
          <BookOpen className="w-3.5 h-3.5" />
          {label}
        </span>
        <button
          type="button"
          onClick={() => setQuote(getRandomChurchQuote(outcome, religion))}
          className="inline-flex items-center gap-1 text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
          title="Read another reflection"
        >
          <RefreshCw className="w-3 h-3" />
          Another
        </button>
      </div>
      <p className="text-xs sm:text-sm italic leading-relaxed">“{quote.text}”</p>
      <div className="text-[11px] font-mono opacity-80">— {quote.source}</div>
    </div>
  );
}
