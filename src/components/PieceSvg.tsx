import type {Color, PieceSymbol} from 'chess.js';
import type {PieceStyleId} from '../types/chess';

interface PieceSvgProps {
  type: PieceSymbol;
  color: Color;
  styleId?: PieceStyleId;
  className?: string;
}

export function PieceSvg({
  type,
  color,
  styleId = 'neo',
  className = 'w-full h-full',
}: PieceSvgProps) {
  const isWhite = color === 'w';

  if (styleId === 'angelic') {
    return renderAngelicGoldSilverPiece(type, color, className);
  }

  if (styleId === 'biblical') {
    return renderBiblicalChurchPiece(type, color, className);
  }

  if (styleId === 'high-contrast') {
    const fill = isWhite ? '#FFFFFF' : '#090D12';
    const stroke = isWhite ? '#090D12' : '#F8FAFC';
    const detail = isWhite ? '#090D12' : '#E2E8F0';
    return renderPieceSvg(
      type,
      fill,
      stroke,
      detail,
      isWhite ? '#CBD5E1' : '#334155',
      3.1,
      className,
      color,
    );
  }

  if (styleId === 'neo') {
    const fill = isWhite ? '#FFFFFF' : '#575451';
    const stroke = isWhite ? '#2F2D2A' : '#1E1D1B';
    const detail = isWhite ? '#383531' : '#D4D1CC';
    return renderPieceSvg(
      type,
      fill,
      stroke,
      detail,
      isWhite ? '#D6D4CE' : '#3C3936',
      2.3,
      className,
      color,
      true,
    );
  }

  // Classic Staunton
  const fill = isWhite ? '#FAF5E8' : '#23282E';
  const stroke = isWhite ? '#1B2026' : '#0D1014';
  const detail = isWhite ? '#252B33' : '#D5CFC0';
  const shade = isWhite ? '#DFD6C0' : '#3B424B';
  return renderPieceSvg(type, fill, stroke, detail, shade, 2.5, className, color, false);
}

function renderAngelicGoldSilverPiece(
  type: PieceSymbol,
  color: Color,
  className: string,
) {
  const isWhite = color === 'w';
  const uid = isWhite ? 'ang-w' : 'ang-b';
  const stroke = isWhite ? '#5C3D0E' : '#0E1522';
  const trim = isWhite ? '#B87D14' : '#DCE4F0';
  const accent = isWhite ? '#9A6309' : '#CBD5E1';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      shapeRendering="geometricPrecision"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} drop-shadow-[0_2px_3px_rgba(2,6,23,0.34)]`}
      aria-label={`${isWhite ? 'White' : 'Black'} Angelic ${type}`}
    >
      <defs>
        <linearGradient id={`${uid}-body`} x1="16" y1="10" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          {isWhite ? (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#FDF6DF" />
              <stop offset="100%" stopColor="#EBD69C" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#4A5568" />
              <stop offset="55%" stopColor="#263040" />
              <stop offset="100%" stopColor="#141A24" />
            </>
          )}
        </linearGradient>
        <linearGradient id={`${uid}-metal`} x1="14" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
          {isWhite ? (
            <>
              <stop offset="0%" stopColor="#F9DF8B" />
              <stop offset="50%" stopColor="#D8A334" />
              <stop offset="100%" stopColor="#AD7713" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="50%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#8896AA" />
            </>
          )}
        </linearGradient>
      </defs>

      {type === 'p' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Halo ring */}
          <ellipse cx="32" cy="10" rx="6.5" ry="2.2" stroke={`url(#${uid}-metal)`} strokeWidth="2.1" />
          <circle cx="32" cy="18.5" r="7" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <path d="M32 15.2V21.8M29.2 18.5H34.8" stroke={accent} strokeWidth="1.8" />
          <rect x="23" y="25.5" width="18" height="3.6" rx="1.8" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="1.9" />
          <path d="M25.5 29.1H38.5C37 33.8 37 37.8 39 42.2H25C27 37.8 27 33.8 25.5 29.1Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <path d="M21 42.2H43L46 47.6H18L21 42.2Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <rect x="15" y="47.6" width="34" height="5.4" rx="2.6" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2.3" />
        </g>
      )}

      {type === 'r' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M18.5 13H24.2V18H28.8V13H35.2V18H39.8V13H45.5V23.5L41.8 27H22.2L18.5 23.5V13Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <path d="M23 27H41L42.5 43.2H21.5L23 27Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          {/* Sanctuary arch & cross */}
          <path d="M28.5 41V34C28.5 31.8 30 30.2 32 30.2C34 30.2 35.5 31.8 35.5 34V41H28.5Z" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="1.7" />
          <path d="M32 32.2V38.8M29.8 34.8H34.2" stroke={stroke} strokeWidth="1.6" />
          <path d="M18.5 43.2H45.5L47.5 47.8H16.5L18.5 43.2Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <rect x="14.5" y="47.8" width="35" height="5.5" rx="2.6" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2.3" />
        </g>
      )}

      {type === 'n' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Winged crest accent */}
          <path d="M35 13.5C42 14.5 47.5 19.5 49 26.5C45.5 24 42.5 23 39.5 23.5" stroke={`url(#${uid}-metal)`} strokeWidth="2.2" />
          <path d="M22 44.2C22.5 36.2 25.5 32.2 29 29.2C25.5 29.2 22.5 30.2 19.5 31.2C17 32 15 30.2 15.8 27.5C17.2 22.9 21.5 18.5 26.5 16.2L26 10.8L31.5 13.8C38.5 13.6 44.5 19 46 27.3C47.2 34 45 39.8 42.5 44.2H22Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <path d="M34.5 19.2C39.2 21.5 41.5 27.2 40.2 35.2" stroke={`url(#${uid}-metal)`} strokeWidth="2.5" />
          <circle cx="24" cy="21.8" r="1.6" fill={accent} />
          <path d="M32 34V40.5M29 37H35" stroke={accent} strokeWidth="1.9" />
          <rect x="15.5" y="44.2" width="33" height="4" rx="2" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.2" />
          <rect x="14" y="48.2" width="36" height="5.3" rx="2.6" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2.3" />
        </g>
      )}

      {type === 'b' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M32 7V14M29 10H35" stroke={`url(#${uid}-metal)`} strokeWidth="2.6" />
          <path d="M32 14.5C24.5 19 21 25.5 22.5 32.5C23.5 36 25.5 38.2 25.5 41.5H38.5C38.5 38.2 40.5 36 41.5 32.5C43 25.5 39.5 19 32 14.5Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <path d="M27.5 25L36 19.5" stroke={trim} strokeWidth="2.2" />
          <path d="M32 24.5V34.5M28.5 28.5H35.5" stroke={accent} strokeWidth="2.2" />
          <rect x="21.5" y="38.5" width="21" height="3.8" rx="1.9" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2" />
          <path d="M19.5 42.3H44.5L46 47.5H18L19.5 42.3Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <rect x="15" y="47.5" width="34" height="5.5" rx="2.6" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2.3" />
        </g>
      )}

      {type === 'q' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M13.5 22.5C13.5 12.5 21.8 6.8 32 6.8C42.2 6.8 50.5 12.5 50.5 22.5" stroke={`url(#${uid}-metal)`} strokeWidth="2" strokeDasharray="3 2.5" />
          <circle cx="16" cy="20" r="2.3" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="1.7" />
          <circle cx="24" cy="14.5" r="2.3" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="1.7" />
          <circle cx="32" cy="11.2" r="2.9" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="1.8" />
          <circle cx="40" cy="14.5" r="2.3" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="1.7" />
          <circle cx="48" cy="20" r="2.3" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="1.7" />
          <path d="M16.5 22.5L22.5 36.5H41.5L47.5 22.5L39.5 30.5L40 17L32 28.5L24 17L24.5 30.5L16.5 22.5Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.2" />
          <path d="M32 30.2V35.2M29.8 32.7H34.2" stroke={accent} strokeWidth="1.9" />
          <rect x="20" y="36.5" width="24" height="4" rx="2" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2" />
          <path d="M19 40.5H45L46.5 47H17.5L19 40.5Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <rect x="14.5" y="47" width="35" height="5.8" rx="2.6" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2.3" />
        </g>
      )}

      {type === 'k' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="32" cy="12" rx="11" ry="4" stroke={`url(#${uid}-metal)`} strokeWidth="1.6" opacity="0.85" />
          <path d="M32 6.2V17.5M26.5 11.4H37.5" stroke={`url(#${uid}-metal)`} strokeWidth="3.2" />
          <path d="M27.5 18.5C27.5 17 29.5 16 32 16C34.5 16 36.5 17 36.5 18.5C36.5 20.5 34 22 32 22C30 22 27.5 20.5 27.5 18.5Z" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2" />
          <path d="M16.5 28.5C15.5 23.5 20.5 20 25.5 22.5C28.5 24 30.5 26 32 28.5C33.5 26 35.5 24 38.5 22.5C43.5 20 48.5 23.5 47.5 28.5L43 40H21L16.5 28.5Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <path d="M32 28.5V38M28.5 33H35.5" stroke={accent} strokeWidth="2.1" />
          <rect x="19" y="40" width="26" height="4" rx="2" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2.1" />
          <path d="M18.5 44H45.5L47 48.2H17L18.5 44Z" fill={`url(#${uid}-body)`} stroke={stroke} strokeWidth="2.3" />
          <rect x="14.5" y="48.2" width="35" height="5.5" rx="2.6" fill={`url(#${uid}-metal)`} stroke={stroke} strokeWidth="2.3" />
        </g>
      )}
    </svg>
  );
}

function renderBiblicalChurchPiece(
  type: PieceSymbol,
  color: Color,
  className: string,
) {
  const isWhite = color === 'w';
  const fill = isWhite ? '#FFF9EB' : '#201929';
  const stroke = isWhite ? '#452A11' : '#120C18';
  const gold = isWhite ? '#D97706' : '#F59E0B';
  const inner = isWhite ? '#B45309' : '#FCD34D';
  const shade = isWhite ? '#EFE2C1' : '#342A42';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      shapeRendering="geometricPrecision"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} drop-shadow-[0_2px_3px_rgba(2,6,23,0.3)]`}
      aria-label={`${isWhite ? 'White' : 'Black'} Biblical ${type}`}
    >
      {/* Choir Acolyte / Pilgrim Pillar Pawn */}
      {type === 'p' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle cx="32" cy="17.5" r="7" fill={fill} stroke={stroke} strokeWidth="2.4" />
          <path d="M32 14V21M29 17.5H35" stroke={inner} strokeWidth="1.9" />
          <rect
            x="23.5"
            y="24.5"
            width="17"
            height="3.5"
            rx="1.75"
            fill={gold}
            stroke={stroke}
            strokeWidth="2"
          />
          <path
            d="M25.5 28H38.5C37 33 37 37.5 39 42H25C27 37.5 27 33 25.5 28Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
          />
          <path d="M21 42H43L46 47.5H18L21 42Z" fill={shade} stroke={stroke} strokeWidth="2.4" />
          <rect
            x="15"
            y="47.5"
            width="34"
            height="5.5"
            rx="2.5"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.4"
          />
        </g>
      )}

      {/* Stone Temple Watchtower / Bell Tower Rook */}
      {type === 'r' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M19 13H24.5V18H29V13H35V18H39.5V13H45V23.5L41.5 27H22.5L19 23.5V13Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
          />
          <path d="M23 27H41L42.5 43.5H21.5L23 27Z" fill={fill} stroke={stroke} strokeWidth="2.4" />
          {/* Cathedral arch window + cross */}
          <path
            d="M28.5 41V34C28.5 31.8 30 30.2 32 30.2C34 30.2 35.5 31.8 35.5 34V41H28.5Z"
            fill={shade}
            stroke={inner}
            strokeWidth="1.8"
          />
          <path d="M32 32.5V39M29.8 35H34.2" stroke={inner} strokeWidth="1.6" />
          <path d="M18.5 43.5H45.5L47.5 48H16.5L18.5 43.5Z" fill={shade} stroke={stroke} strokeWidth="2.4" />
          <rect
            x="14.5"
            y="48"
            width="35"
            height="5.5"
            rx="2.5"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.4"
          />
        </g>
      )}

      {/* Noble Warhorse of Faith Knight */}
      {type === 'n' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M22 44.5C22.5 36.5 25.5 32.5 29 29.5C25.5 29.5 22.5 30.5 19.5 31.5C17 32.3 15 30.5 15.8 27.8C17.2 23.2 21.5 18.8 26.5 16.5L26 11L31.5 14C38.5 13.8 44.5 19.2 46 27.5C47.2 34.2 45 40 42.5 44.5H22Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
          />
          {/* Gold bridle & shield cross crest */}
          <path d="M34.5 19.5C39.2 21.8 41.5 27.5 40.2 35.5" stroke={gold} strokeWidth="2.4" />
          <circle cx="24" cy="22" r="1.6" fill={inner} />
          <path d="M32 34V41M29 37H35" stroke={inner} strokeWidth="2" />
          <rect
            x="15.5"
            y="44.5"
            width="33"
            height="4"
            rx="2"
            fill={shade}
            stroke={stroke}
            strokeWidth="2.2"
          />
          <rect
            x="14"
            y="48.5"
            width="36"
            height="5.2"
            rx="2.5"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.4"
          />
        </g>
      )}

      {/* Cathedral Mitre Bishop with Cross */}
      {type === 'b' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M32 7.5V14.5M29 10.5H35" stroke={gold} strokeWidth="2.6" />
          <path
            d="M32 14.5C24.5 19 21 25.5 22.5 32.5C23.5 36 25.5 38.2 25.5 41.5H38.5C38.5 38.2 40.5 36 41.5 32.5C43 25.5 39.5 19 32 14.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
          />
          <path d="M27.5 25L36 19.5" stroke={gold} strokeWidth="2.2" />
          <path d="M32 24.5V34.5M28.5 28.5H35.5" stroke={inner} strokeWidth="2.2" />
          <rect
            x="21.5"
            y="38.5"
            width="21"
            height="3.8"
            rx="1.9"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.1"
          />
          <path d="M19.5 42.3H44.5L46 47.5H18L19.5 42.3Z" fill={shade} stroke={stroke} strokeWidth="2.4" />
          <rect
            x="15"
            y="47.5"
            width="34"
            height="5.5"
            rx="2.5"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.4"
          />
        </g>
      )}

      {/* Star of Bethlehem Halo Queen */}
      {type === 'q' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {/* Radiant Halo Arc */}
          <path
            d="M14 23C14 13.5 22 7.5 32 7.5C42 7.5 50 13.5 50 23"
            stroke={gold}
            strokeWidth="1.8"
            strokeDasharray="3 3"
          />
          <circle cx="16" cy="20" r="2.2" fill={gold} stroke={stroke} strokeWidth="1.8" />
          <circle cx="24" cy="14.5" r="2.2" fill={gold} stroke={stroke} strokeWidth="1.8" />
          <circle cx="32" cy="11.5" r="2.7" fill={gold} stroke={stroke} strokeWidth="1.8" />
          <circle cx="40" cy="14.5" r="2.2" fill={gold} stroke={stroke} strokeWidth="1.8" />
          <circle cx="48" cy="20" r="2.2" fill={gold} stroke={stroke} strokeWidth="1.8" />
          <path
            d="M16.5 22.5L22.5 36.5H41.5L47.5 22.5L39.5 30.5L40 17L32 28.5L24 17L24.5 30.5L16.5 22.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.3"
          />
          <path d="M32 30.5V35.5M29.8 33H34.2" stroke={inner} strokeWidth="1.8" />
          <rect
            x="20"
            y="36.5"
            width="24"
            height="4"
            rx="2"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.1"
          />
          <path d="M19 40.5H45L46.5 47H17.5L19 40.5Z" fill={shade} stroke={stroke} strokeWidth="2.4" />
          <rect
            x="14.5"
            y="47"
            width="35"
            height="5.8"
            rx="2.6"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.4"
          />
        </g>
      )}

      {/* Sovereign Cross Crown King */}
      {type === 'k' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M32 6.5V17.5M26.5 11.5H37.5" stroke={gold} strokeWidth="3.2" />
          <path
            d="M27.5 18.5C27.5 17 29.5 16 32 16C34.5 16 36.5 17 36.5 18.5C36.5 20.5 34 22 32 22C30 22 27.5 20.5 27.5 18.5Z"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.1"
          />
          <path
            d="M16.5 28.5C15.5 23.5 20.5 20 25.5 22.5C28.5 24 30.5 26 32 28.5C33.5 26 35.5 24 38.5 22.5C43.5 20 48.5 23.5 47.5 28.5L43 40H21L16.5 28.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
          />
          <path d="M32 28.5V38M28.5 33H35.5" stroke={inner} strokeWidth="2.1" />
          <rect
            x="19"
            y="40"
            width="26"
            height="4"
            rx="2"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.2"
          />
          <path d="M18.5 44H45.5L47 48.2H17L18.5 44Z" fill={shade} stroke={stroke} strokeWidth="2.4" />
          <rect
            x="14.5"
            y="48.2"
            width="35"
            height="5.5"
            rx="2.5"
            fill={gold}
            stroke={stroke}
            strokeWidth="2.4"
          />
        </g>
      )}
    </svg>
  );
}

function renderPieceSvg(
  type: PieceSymbol,
  fill: string,
  stroke: string,
  detail: string,
  shade: string,
  strokeWidth: number,
  className: string,
  color: Color,
  neo = false,
) {
  const rx = neo ? '3' : '2.2';
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      shapeRendering="geometricPrecision"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} drop-shadow-[0_1.5px_2px_rgba(2,6,23,0.26)]`}
      aria-label={`${color === 'w' ? 'White' : 'Black'} ${type}`}
    >
      {type === 'p' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle
            cx="32"
            cy="18.5"
            r={neo ? '8' : '7.4'}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          {!neo && (
            <path d="M27.5 14.5C29 13 31 12.6 32.5 13" stroke={shade} strokeWidth="2" />
          )}
          <path
            d="M25 27.5H39C37.5 31.5 36.8 36 38.5 41.5H25.5C27.2 36 26.5 31.5 25 27.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <rect
            x="23"
            y="24.5"
            width="18"
            height="3.5"
            rx="1.75"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.85}
          />
          <path
            d="M21 41.5H43L46 47.5H18L21 41.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <rect
            x="15"
            y="47.5"
            width="34"
            height="5.5"
            rx={rx}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <line
            x1="20"
            y1="45"
            x2="44"
            y2="45"
            stroke={detail}
            strokeWidth="1.5"
            opacity="0.45"
          />
        </g>
      )}

      {type === 'r' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M19 14H24.5V19H29V14H35V19H39.5V14H45V24L41.5 27.5H22.5L19 24V14Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <path
            d="M23.5 27.5H40.5L42 43.5H22L23.5 27.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <path
            d="M19 43.5H45L47.5 48H16.5L19 43.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <rect
            x="14.5"
            y="48"
            width="35"
            height="5.5"
            rx={rx}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <line
            x1="25"
            y1="31.5"
            x2="39"
            y2="31.5"
            stroke={detail}
            strokeWidth="1.6"
            opacity="0.45"
          />
          <line
            x1="23.5"
            y1="40"
            x2="40.5"
            y2="40"
            stroke={detail}
            strokeWidth="1.6"
            opacity="0.45"
          />
        </g>
      )}

      {type === 'n' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M22 44.5C22.5 36.5 25.5 32.5 29 29.5C25.5 29.5 22.5 30.5 19.5 31.5C17 32.3 15 30.5 15.8 27.8C17.2 23.2 21.5 18.8 26.5 16.5L26 11.5L31.5 14.5C38.5 14.2 44.5 19.2 46 27.5C47.2 34.2 45 40 42.5 44.5H22Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <path d="M34.5 19.5C39.2 21.8 41.5 27.5 40.2 35.5" stroke={shade} strokeWidth="2.3" />
          <circle cx="24" cy="22.5" r="1.6" fill={detail} />
          <rect
            x="15.5"
            y="44.5"
            width="33"
            height="4.5"
            rx="2"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.95}
          />
          <rect
            x="14"
            y="49"
            width="36"
            height="5"
            rx={rx}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        </g>
      )}

      {type === 'b' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle
            cx="32"
            cy="11"
            r="3"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.9}
          />
          <path
            d="M32 14.5C25 18.5 21.5 25 23 32C24 35.5 25.5 38 25.5 41.5H38.5C38.5 38 40 35.5 41 32C42.5 25 39 18.5 32 14.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <path d="M28 24.5L35.5 19.5" stroke={detail} strokeWidth="2.1" />
          <path d="M32 23V29M29 26H35" stroke={detail} strokeWidth="1.8" opacity="0.7" />
          <rect
            x="22"
            y="38.5"
            width="20"
            height="3.8"
            rx="1.9"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.85}
          />
          <path
            d="M20 42.3H44L46 47.5H18L20 42.3Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <rect
            x="15"
            y="47.5"
            width="34"
            height="5.5"
            rx={rx}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        </g>
      )}

      {type === 'q' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle cx="15" cy="20" r="2.3" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="23" cy="14.5" r="2.3" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="32" cy="12" r="2.6" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="41" cy="14.5" r="2.3" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="49" cy="20" r="2.3" fill={fill} stroke={stroke} strokeWidth="2" />
          <path
            d="M16 22.5L22.5 36.5H41.5L48 22.5L39.5 30.5L40.5 17L32 28.5L23.5 17L24.5 30.5L16 22.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.95}
          />
          <rect
            x="20"
            y="36.5"
            width="24"
            height="4"
            rx="2"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.88}
          />
          <path
            d="M19 40.5H45L46.5 47H17.5L19 40.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.95}
          />
          <rect
            x="14.5"
            y="47"
            width="35"
            height="5.8"
            rx={rx}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <line
            x1="21.5"
            y1="43.8"
            x2="42.5"
            y2="43.8"
            stroke={detail}
            strokeWidth="1.5"
            opacity="0.45"
          />
        </g>
      )}

      {type === 'k' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M32 9V17.5M28 13H36" stroke={stroke} strokeWidth="3" />
          <path
            d="M27.5 18.5C27.5 17 29.5 16 32 16C34.5 16 36.5 17 36.5 18.5C36.5 20.5 34 22 32 22C30 22 27.5 20.5 27.5 18.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.88}
          />
          <path
            d="M16.5 28.5C15.5 23.5 20.5 20 25.5 22.5C28.5 24 30.5 26 32 28.5C33.5 26 35.5 24 38.5 22.5C43.5 20 48.5 23.5 47.5 28.5L43 40H21L16.5 28.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          <line
            x1="32"
            y1="28.5"
            x2="32"
            y2="39"
            stroke={detail}
            strokeWidth="1.7"
            opacity="0.45"
          />
          <rect
            x="19"
            y="40"
            width="26"
            height="4"
            rx="2"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.92}
          />
          <path
            d="M18.5 44H45.5L47 48.2H17L18.5 44Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth * 0.95}
          />
          <rect
            x="14.5"
            y="48.2"
            width="35"
            height="5.5"
            rx={rx}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        </g>
      )}
    </svg>
  );
}
