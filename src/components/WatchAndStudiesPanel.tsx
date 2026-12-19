import React, {useEffect, useMemo, useState} from 'react';
import {Chess} from 'chess.js';
import {BookOpen, ChevronLeft, ChevronRight, Pause, Play, Radio, Trophy, Tv} from 'lucide-react';

interface StudyChapter {
  id: string;
  title: string;
  note: string;
  moves: string[];
}

interface CuratedStudy {
  id: string;
  title: string;
  author: string;
  level: string;
  chapters: StudyChapter[];
}

const CURATED_STUDIES: CuratedStudy[] = [
  {
    id: 'study-italian',
    title: 'Mastering the Italian Center',
    author: 'ChessEon Academy',
    level: 'Beginner · 3 Chapters',
    chapters: [
      {
        id: 'ch1',
        title: '1. Giuoco Piano Setup',
        note: 'Control the center with c3 and d3 while castling early.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O'],
      },
      {
        id: 'ch2',
        title: '2. Evans Gambit Attack',
        note: 'Offer b4 to win crucial central tempos against the c5 bishop.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O'],
      },
      {
        id: 'ch3',
        title: '3. Fried Liver Strike',
        note: 'Sacrifice on f7 when Black recaptures prematurely on d5.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+'],
      },
    ],
  },
  {
    id: 'study-endgames',
    title: 'Must-Know Endgame Patterns',
    author: 'ChessEon Endgames',
    level: 'Intermediate · 2 Chapters',
    chapters: [
      {
        id: 'e1',
        title: '1. Opera Mate Blueprint',
        note: 'Deflect the defender with Qb8+ to deliver rook mate on d8.',
        moves: ['e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5', 'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3'],
      },
      {
        id: 'e2',
        title: '2. Legal Trap Pattern',
        note: 'Spot tactical queen sacrifices when knights and bishops point at f7.',
        moves: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'],
      },
    ],
  },
];

interface TvChannel {
  id: string;
  label: string;
  match: string;
  timeControl: string;
  moves: string[];
}

const TV_CHANNELS: TvChannel[] = [
  {
    id: 'bullet',
    label: 'Bullet TV',
    match: 'GM Hikaru vs GM Firouzja',
    timeControl: '1+0',
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5', 'Ndb5', 'd6', 'Bg5', 'a6', 'Na3', 'b5'],
  },
  {
    id: 'blitz',
    label: 'Blitz TV',
    match: 'GM Sindarov vs GM Assaubayeva',
    timeControl: '3+0',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5', 'O-O', 'Nc6', 'd5', 'Ne7'],
  },
  {
    id: 'rapid',
    label: 'Rapid TV',
    match: 'GM Gukesh vs GM Praggnanandhaa',
    timeControl: '10+0',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O'],
  },
  {
    id: 'classical',
    label: 'Classical TV',
    match: 'GM Carlsen vs GM Caruana',
    timeControl: '90+30',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nf3', 'Nf6', 'g3', 'Be7', 'Bg2', 'O-O', 'O-O', 'dxc4', 'Qc2', 'a6', 'Qxc4', 'b5'],
  },
];

const BROADCAST_SCHEDULE = [
  {title: 'ChessEon Grand Arena Final', time: 'Live Replay', round: 'Round 9', players: 'Carlsen · Gukesh · Hikaru'},
  {title: 'Speed Chess Champions Cup', time: 'Today · 18:00 UTC', round: 'Semifinal', players: 'Firouzja · Arjun · Sindarov'},
  {title: 'World Women’s Blitz Showcase', time: 'Tomorrow · 15:00 UTC', round: 'Finals', players: 'Assaubayeva · Humpy · Khadem'},
];

const PIECE_GLYPHS: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

function MiniBoardView({moves, ply}: {moves: string[]; ply: number}) {
  const board = useMemo(() => {
    const g = new Chess();
    for (let i = 0; i < Math.min(ply, moves.length); i++) {
      try {
        g.move(moves[i]);
      } catch {
        break;
      }
    }
    return g.board();
  }, [moves, ply]);

  return (
    <div className="grid grid-cols-8 aspect-square w-full max-w-[260px] rounded-xl overflow-hidden border border-[#D4A135]/30 shadow-lg">
      {board.map((row, r) =>
        row.map((sq, c) => {
          const light = (r + c) % 2 === 0;
          return (
            <div
              key={`${r}-${c}`}
              className={`flex items-center justify-center text-lg sm:text-xl leading-none select-none ${
                light ? 'bg-[#EBECD0] text-[#1F2937]' : 'bg-[#739552] text-[#0F172A]'
              }`}
            >
              {sq ? (
                <span className={sq.color === 'w' ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]' : 'text-[#111827]'}>
                  {PIECE_GLYPHS[`${sq.color}${sq.type}`]}
                </span>
              ) : null}
            </div>
          );
        }),
      )}
    </div>
  );
}

export const WatchAndStudiesPanel: React.FC = () => {
  const [view, setView] = useState<'watch' | 'studies'>('watch');
  const [channelIdx, setChannelIdx] = useState(0);
  const [tvPly, setTvPly] = useState(4);
  const [playing, setPlaying] = useState(true);

  const [studyIdx, setStudyIdx] = useState(0);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [studyPly, setStudyPly] = useState(0);

  const channel = TV_CHANNELS[channelIdx];
  const study = CURATED_STUDIES[studyIdx];
  const chapter = study.chapters[chapterIdx];

  useEffect(() => {
    if (view !== 'watch' || !playing) return;
    const id = window.setInterval(() => {
      setTvPly((p) => (p >= channel.moves.length ? 0 : p + 1));
    }, 1500);
    return () => window.clearInterval(id);
  }, [view, playing, channel.moves.length]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('watch')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              view === 'watch'
                ? 'bg-[#D4A135] text-[#0D1117]'
                : 'border border-white/10 bg-[#161B22] text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Tv className="h-3.5 w-3.5" />
            Watch & Broadcasts
          </button>
          <button
            onClick={() => setView('studies')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              view === 'studies'
                ? 'bg-[#D4A135] text-[#0D1117]'
                : 'border border-white/10 bg-[#161B22] text-[#9CA3AF] hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Curated Studies
          </button>
        </div>
      </div>

      {view === 'watch' ? (
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="rounded-2xl border border-white/10 bg-[#11161F] p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {TV_CHANNELS.map((ch, idx) => (
                <button
                  key={ch.id}
                  onClick={() => {
                    setChannelIdx(idx);
                    setTvPly(2);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    channelIdx === idx
                      ? 'bg-[#22C55E]/20 text-[#86EFAC] border border-[#22C55E]/40'
                      : 'bg-[#0D1117] text-[#9CA3AF] border border-white/10 hover:text-white'
                  }`}
                >
                  {ch.label} · {ch.timeControl}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <MiniBoardView moves={channel.moves} ply={tvPly} />
              <div className="flex-1 space-y-3 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#22C55E]">
                  <Radio className="h-3.5 w-3.5" />
                  Featured Replay
                </div>
                <div className="text-lg font-bold text-white">{channel.match}</div>
                <div className="text-xs text-[#9CA3AF] tabular-nums">
                  {channel.label} · Move {tvPly} of {channel.moves.length}
                </div>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    onClick={() => setTvPly((p) => Math.max(0, p - 1))}
                    className="rounded-lg border border-white/10 bg-[#0D1117] p-2 text-white hover:border-[#D4A135]/40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setPlaying((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A135] px-3 py-1.5 text-xs font-bold text-[#0D1117] cursor-pointer"
                  >
                    {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    onClick={() => setTvPly((p) => Math.min(channel.moves.length, p + 1))}
                    className="rounded-lg border border-white/10 bg-[#0D1117] p-2 text-white hover:border-[#D4A135]/40 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#11161F] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#D4A135]">
              <Trophy className="h-3.5 w-3.5" />
              Tournament Broadcasts
            </div>
            <div className="space-y-2.5">
              {BROADCAST_SCHEDULE.map((item) => (
                <div key={item.title} className="rounded-xl border border-white/10 bg-[#0D1117] p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{item.title}</span>
                    <span className="text-[10px] font-semibold text-[#22C55E] whitespace-nowrap">{item.round}</span>
                  </div>
                  <div className="text-xs text-[#9CA3AF]">
                    {item.time} · {item.players}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <div className="space-y-2">
            {CURATED_STUDIES.map((st, idx) => (
              <button
                key={st.id}
                onClick={() => {
                  setStudyIdx(idx);
                  setChapterIdx(0);
                  setStudyPly(0);
                }}
                className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                  studyIdx === idx
                    ? 'border-[#D4A135] bg-[#D4A135]/10 text-white'
                    : 'border-white/10 bg-[#11161F] text-[#9CA3AF] hover:border-white/25'
                }`}
              >
                <div className="text-sm font-bold">{st.title}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{st.author} · {st.level}</div>
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#11161F] p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {study.chapters.map((ch, idx) => (
                <button
                  key={ch.id}
                  onClick={() => {
                    setChapterIdx(idx);
                    setStudyPly(0);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    chapterIdx === idx
                      ? 'bg-[#D4A135] text-[#0D1117]'
                      : 'bg-[#0D1117] text-[#9CA3AF] border border-white/10 hover:text-white'
                  }`}
                >
                  {ch.title}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <MiniBoardView moves={chapter.moves} ply={studyPly} />
              <div className="flex-1 space-y-3">
                <h4 className="text-base font-bold text-white">{chapter.title}</h4>
                <p className="text-sm text-[#9CA3AF]">{chapter.note}</p>
                <div className="flex flex-wrap gap-1 text-xs font-mono text-[#D1D5DB]">
                  {chapter.moves.map((m, i) => (
                    <button
                      key={`${m}-${i}`}
                      onClick={() => setStudyPly(i + 1)}
                      className={`rounded px-1.5 py-0.5 cursor-pointer ${
                        studyPly === i + 1 ? 'bg-[#D4A135] text-[#0D1117] font-bold' : 'bg-[#0D1117] hover:bg-white/10'
                      }`}
                    >
                      {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
