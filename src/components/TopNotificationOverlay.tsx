import {
  AlertTriangle,
  Award,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Flame,
  Globe2,
  Trash2,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {ACHIEVEMENT_MAP} from '../catalog/achievements';
import {formatRelativeTime, type AppNotice, type AppNoticeKind} from '../utils/appNotify';
import {AchievementGlyph} from './EquippedBadgeTag';

function getNoticeTone(kind: AppNoticeKind): {
  shell: string;
  accent: string;
  iconBg: string;
  titleText: string;
  subText: string;
  bar: string;
} {
  switch (kind) {
    case 'win':
      return {
        shell: 'bg-[#0F2318]/95 border-[#22C55E]/70 shadow-[0_14px_40px_-8px_rgba(34,197,94,0.42)]',
        accent: 'text-[#4ADE80]',
        iconBg: 'bg-[#22C55E]/20 border border-[#22C55E]/40',
        titleText: 'text-[#ECFDF5]',
        subText: 'text-[#86EFAC]',
        bar: 'bg-[#22C55E]',
      };
    case 'correct':
      return {
        shell: 'bg-[#10241A]/95 border-[#34D399]/65 shadow-[0_12px_32px_-8px_rgba(16,185,129,0.36)]',
        accent: 'text-[#34D399]',
        iconBg: 'bg-[#10B981]/20 border border-[#10B981]/40',
        titleText: 'text-[#ECFDF5]',
        subText: 'text-[#A7F3D0]',
        bar: 'bg-[#10B981]',
      };
    case 'achievement':
      return {
        shell: 'bg-[#261D0A]/95 border-[#FACC15]/75 shadow-[0_14px_40px_-8px_rgba(212,161,53,0.45)]',
        accent: 'text-[#FACC15]',
        iconBg: 'bg-[#D4A135]/20 border border-[#FACC15]/40',
        titleText: 'text-[#FEF9C3]',
        subText: 'text-[#EAB308]',
        bar: 'bg-[#FACC15]',
      };
    case 'country':
      return {
        shell: 'bg-[#0D212F]/95 border-[#38BDF8]/70 shadow-[0_14px_36px_-8px_rgba(56,189,248,0.38)]',
        accent: 'text-[#38BDF8]',
        iconBg: 'bg-[#38BDF8]/20 border border-[#38BDF8]/40',
        titleText: 'text-[#E0F2FE]',
        subText: 'text-[#7DD3FC]',
        bar: 'bg-[#38BDF8]',
      };
    case 'streak':
      return {
        shell: 'bg-[#271909]/95 border-[#FB923C]/70 shadow-[0_14px_36px_-8px_rgba(251,146,60,0.38)]',
        accent: 'text-[#FB923C]',
        iconBg: 'bg-[#FB923C]/20 border border-[#FB923C]/40',
        titleText: 'text-[#FFEDD5]',
        subText: 'text-[#FDBA74]',
        bar: 'bg-[#FB923C]',
      };
    case 'warning':
      return {
        shell: 'bg-[#261C0A]/95 border-[#F59E0B]/65 shadow-[0_12px_30px_-8px_rgba(245,158,11,0.3)]',
        accent: 'text-[#FBBF24]',
        iconBg: 'bg-[#F59E0B]/20 border border-[#F59E0B]/35',
        titleText: 'text-[#FEF3C7]',
        subText: 'text-[#FCD34D]',
        bar: 'bg-[#F59E0B]',
      };
    case 'error':
      return {
        shell: 'bg-[#291216]/95 border-[#F43F5E]/65 shadow-[0_12px_30px_-8px_rgba(244,63,94,0.32)]',
        accent: 'text-[#FB7185]',
        iconBg: 'bg-[#F43F5E]/20 border border-[#F43F5E]/40',
        titleText: 'text-[#FFE4E6]',
        subText: 'text-[#FDA4AF]',
        bar: 'bg-[#F43F5E]',
      };
    default:
      return {
        shell: 'bg-[#161B22]/95 border-[#D4A135]/55 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6)]',
        accent: 'text-[#D4A135]',
        iconBg: 'bg-[#D4A135]/15 border border-[#D4A135]/35',
        titleText: 'text-[#F0F3F6]',
        subText: 'text-[#C9D1D9]',
        bar: 'bg-[#D4A135]',
      };
  }
}

function NoticeIcon({notice, className}: {notice: AppNotice; className?: string}) {
  if (notice.achievementId && ACHIEVEMENT_MAP[notice.achievementId]) {
    return (
      <AchievementGlyph
        iconKey={ACHIEVEMENT_MAP[notice.achievementId].icon}
        className={className ?? 'w-4 h-4'}
      />
    );
  }
  if (notice.flag) {
    return (
      <span className="text-base leading-none" aria-hidden="true">
        {notice.flag}
      </span>
    );
  }
  switch (notice.kind) {
    case 'win':
      return <Trophy className={className ?? 'w-4 h-4'} />;
    case 'correct':
      return <CheckCircle2 className={className ?? 'w-4 h-4'} />;
    case 'achievement':
      return <Award className={className ?? 'w-4 h-4'} />;
    case 'country':
      return <Globe2 className={className ?? 'w-4 h-4'} />;
    case 'streak':
      return <Flame className={className ?? 'w-4 h-4'} />;
    case 'warning':
      return <AlertTriangle className={className ?? 'w-4 h-4'} />;
    case 'error':
      return <XCircle className={className ?? 'w-4 h-4'} />;
    default:
      return <Bell className={className ?? 'w-4 h-4'} />;
  }
}

/**
 * Floating top-center celebratory popup stack.
 * Always floats on top of the active board, puzzles, lessons, and Zen Mode.
 */
export function TopNotificationOverlay({
  toasts,
  onDismiss,
  onAction,
}: {
  toasts: AppNotice[];
  onDismiss: (id: string) => void;
  onAction: (notice: AppNotice) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-[max(0.75rem,env(safe-area-inset-top))] sm:top-4 left-1/2 -translate-x-1/2 z-[120] w-[min(94vw,440px)] flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((notice) => {
        const tone = getNoticeTone(notice.kind);
        const ttlMs =
          notice.kind === 'win' || notice.kind === 'achievement' || notice.kind === 'country'
            ? 5800
            : 4200;
        return (
          <div
            key={notice.id}
            role="status"
            className={`pointer-events-auto relative overflow-hidden rounded-xl border backdrop-blur-md px-3.5 py-2.5 flex items-center gap-3 animate-top-toast-in ${tone.shell}`}
          >
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tone.iconBg} ${tone.accent}`}
            >
              <NoticeIcon notice={notice} className="w-4 h-4" />
            </div>

            <div className="min-w-0 flex-1">
              <div className={`text-[13px] font-extrabold leading-tight truncate ${tone.titleText}`}>
                {notice.title}
              </div>
              {notice.subtitle && (
                <div className={`text-[11px] leading-snug mt-0.5 line-clamp-2 ${tone.subText}`}>
                  {notice.subtitle}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {notice.actionLabel && notice.actionType && (
                <button
                  type="button"
                  onClick={() => {
                    onAction(notice);
                    onDismiss(notice.id);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[#FFFFFF] text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  {notice.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(notice.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-md text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <span
              className={`absolute bottom-0 left-0 right-0 h-[2.5px] opacity-80 animate-toast-progress ${tone.bar}`}
              style={{animationDuration: `${ttlMs}ms`}}
              aria-hidden="true"
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Dropdown Notification Center anchored to the top Bell button.
 */
export function NotificationCenterPopover({
  open,
  history,
  pushEnabled,
  onClose,
  onTogglePush,
  onSendTest,
  onMarkAllRead,
  onClear,
  onAction,
}: {
  open: boolean;
  history: AppNotice[];
  pushEnabled: boolean;
  onClose: () => void;
  onTogglePush: () => void;
  onSendTest: () => void;
  onMarkAllRead: () => void;
  onClear: () => void;
  onAction: (notice: AppNotice) => void;
}) {
  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[90] animate-backdrop-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Notifications"
        className="fixed sm:absolute right-2 sm:right-0 top-[calc(3.6rem+env(safe-area-inset-top))] sm:top-full sm:mt-2 z-[95] w-[min(94vw,360px)] rounded-xl bg-[#131820] border border-[#2A323D] shadow-[0_20px_50px_-10px_rgba(0,0,0,0.75)] overflow-hidden animate-popover-in"
      >
        <div className="px-3.5 py-2.5 border-b border-[#242B35] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-[#D4A135] shrink-0" />
            <span className="text-xs font-extrabold text-[#F0F3F6]">Notifications</span>
            <span className="text-[10px] font-mono text-[#8B949E]">({history.length})</span>
          </div>
          <div className="flex items-center gap-1">
            {history.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  title="Mark all read"
                  className="p-1.5 rounded-md text-[#8B949E] hover:text-[#F0F3F6] hover:bg-[#21262D] cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClear}
                  title="Clear notifications"
                  className="p-1.5 rounded-md text-[#8B949E] hover:text-[#FB7185] hover:bg-[#21262D] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="p-1.5 rounded-md text-[#8B949E] hover:text-[#F0F3F6] hover:bg-[#21262D] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="px-3.5 py-2 bg-[#0D1117]/70 border-b border-[#242B35] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onTogglePush}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
              pushEnabled
                ? 'bg-[#1D2E25] border-[#22C55E]/50 text-[#86EFAC]'
                : 'bg-[#161B22] border-[#30363D] text-[#9BA6B2]'
            }`}
          >
            {pushEnabled ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
            <span>{pushEnabled ? 'Alerts On' : 'Alerts Paused'}</span>
          </button>
          <button
            type="button"
            onClick={onSendTest}
            className="px-2.5 py-1 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[11px] font-semibold text-[#FACC15] cursor-pointer"
          >
            Test Alert
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto divide-y divide-[#242B35]/70">
          {history.length === 0 ? (
            <div className="px-4 py-8 text-center space-y-1">
              <p className="text-xs font-bold text-[#C9D1D9]">All caught up</p>
              <p className="text-[11px] text-[#8B949E]">
                Wins, correct moves, puzzles, lessons, and badges will appear here and pop up on top.
              </p>
            </div>
          ) : (
            history.map((item) => {
              const tone = getNoticeTone(item.kind);
              return (
                <div
                  key={item.id}
                  className={`px-3.5 py-2.5 flex items-start gap-2.5 ${
                    item.read ? 'opacity-75' : 'bg-[#1A2029]/60'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${tone.iconBg} ${tone.accent}`}
                  >
                    <NoticeIcon notice={item} className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[#F0F3F6] truncate">
                        {item.title}
                      </span>
                      <span className="text-[10px] text-[#6E7681] shrink-0">
                        {formatRelativeTime(item.timestamp)}
                      </span>
                    </div>
                    {item.subtitle && (
                      <p className="text-[11px] text-[#9BA6B2] leading-snug mt-0.5">
                        {item.subtitle}
                      </p>
                    )}
                    {item.actionLabel && item.actionType && (
                      <button
                        type="button"
                        onClick={() => {
                          onAction(item);
                          onClose();
                        }}
                        className="mt-1.5 text-[11px] font-bold text-[#FACC15] hover:underline cursor-pointer"
                      >
                        {item.actionLabel} →
                      </button>
                    )}
                  </div>
                  {!item.read && (
                    <span
                      className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0 mt-2"
                      aria-label="Unread"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
