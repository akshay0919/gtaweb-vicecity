import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  Play,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { getRound3ProblemByNumber, ROUND3_PROBLEMS } from '../../data/round3Problems';
import {
  clearAllRound3Assignments,
  deleteRound3Assignment,
  saveRound3Config,
  setRound3Status,
  setTeamRound3Qualified,
} from '../../services/round3Service';
import type { Round3Assignment, Round3Config, Round3Status, TeamDocument } from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface AdminRound3TabProps {
  teams: TeamDocument[];
  setTeams: React.Dispatch<React.SetStateAction<TeamDocument[]>>;
  round3Config: Round3Config;
  setRound3Config: React.Dispatch<React.SetStateAction<Round3Config>>;
  assignments: Round3Assignment[];
  onError: (msg: string) => void;
}

const CARD_COUNT_PRESETS = [12, 16, 20, 24];

export const AdminRound3Tab: React.FC<AdminRound3TabProps> = ({
  teams,
  setTeams,
  round3Config,
  setRound3Config,
  assignments,
  onError,
}) => {
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [customCards, setCustomCards] = useState(String(round3Config.cardCount));
  const [savingCards, setSavingCards] = useState(false);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => (t.name ?? '').toLowerCase().includes(q));
  }, [teams, search]);

  const qualifiedCount = useMemo(
    () => teams.filter((t) => Boolean(t.round3Qualified)).length,
    [teams]
  );

  const handleStatusToggle = async (targetStatus: Round3Status) => {
    setBusy(true);
    try {
      const next = await setRound3Status(
        targetStatus,
        round3Config,
        assignments.length > 0
      );
      setRound3Config(next);
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to update Round 3 state.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCardCount = async (countNum: number) => {
    const clamped = Math.max(1, Math.min(ROUND3_PROBLEMS.length, Math.round(countNum) || 16));
    setSavingCards(true);
    setCustomCards(String(clamped));
    try {
      const next = await saveRound3Config({
        ...round3Config,
        cardCount: clamped,
      });
      setRound3Config(next);
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to update card count.');
    } finally {
      setSavingCards(false);
    }
  };

  const handleToggleQualified = async (team: TeamDocument) => {
    const nextVal = !team.round3Qualified;
    try {
      await setTeamRound3Qualified(team.id, nextVal);
      setTeams((prev) =>
        prev.map((t) => (t.id === team.id ? { ...t, round3Qualified: nextVal } : t))
      );
      soundEngine.playClick();
    } catch (err) {
      soundEngine.playError();
      onError(err instanceof Error ? err.message : 'Failed to update qualification status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Round 3 Command Bar (Lock/Unlock & Start Round 3 ONLY) */}
      <section className="glass-panel-pink rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#ffd166]/40">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#ffd166] to-[#ff7b00] flex items-center justify-center text-[#050914] shadow-[0_0_20px_rgba(255,209,102,0.4)]">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech font-bold uppercase border ${
                round3Config.status === 'active'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                  : round3Config.status === 'unlocked'
                    ? 'bg-[#00f5d4]/20 text-[#00f5d4] border-[#00f5d4]/50'
                    : 'bg-white/10 text-white/70 border-white/25'
              }`}
            >
              ROUND 3: {round3Config.status.toUpperCase()}
            </span>
            <p className="text-xs text-white/75 mt-1">
              {qualifiedCount} qualified teams • {assignments.length} / {round3Config.cardCount}{' '}
              cards claimed
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {round3Config.status === 'locked' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusToggle('unlocked')}
              className="vice-btn-cyan px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>Unlock Round 3</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusToggle('locked')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Lock Round 3</span>
            </button>
          )}

          {round3Config.status !== 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusToggle('active')}
              className="vice-btn-primary px-6 py-2.5 rounded-xl font-display text-2xl tracking-wider text-white flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Start Round 3</span>
            </button>
          )}
        </div>
      </section>

      {/* Configurable Number of Cards */}
      <section className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-white/15">
        <div>
          <h3 className="font-display text-2xl text-white tracking-wider">
            Number of Challenge Cards
          </h3>
          <p className="text-xs text-white/65">
            Configure how many numbered cards appear in Round 3 (max {ROUND3_PROBLEMS.length} code
            problems).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CARD_COUNT_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              disabled={savingCards}
              onClick={() => handleSaveCardCount(n)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-mono-tech font-bold cursor-pointer transition ${
                round3Config.cardCount === n
                  ? 'bg-[#00f5d4] text-[#050914] border-white'
                  : 'bg-black/45 border-white/15 text-white/80 hover:bg-white/10'
              }`}
            >
              {n} Cards
            </button>
          ))}

          <div className="flex items-center gap-1.5 ml-2">
            <input
              type="number"
              min={1}
              max={ROUND3_PROBLEMS.length}
              value={customCards}
              onChange={(e) => setCustomCards(e.target.value)}
              className="w-20 px-3 py-2 rounded-xl bg-black/55 border border-white/20 text-white font-mono-tech text-sm"
            />
            <button
              type="button"
              disabled={savingCards}
              onClick={() => handleSaveCardCount(Number(customCards))}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-white cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left: Team Qualification Controls */}
        <section className="glass-panel rounded-3xl p-5 border border-white/15 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-[#00f5d4]" />
              <h3 className="font-display text-2xl text-white tracking-wider">
                Team Qualification ({qualifiedCount}/{teams.length})
              </h3>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search team..."
                className="pl-9 pr-3 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#00f5d4]"
              />
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto pr-1 space-y-2">
            {filteredTeams.map((t) => {
              const qualified = Boolean(t.round3Qualified);
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black/40 border border-white/10"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-white truncate">{t.name}</div>
                    <div className="text-[11px] font-mono-tech text-white/50">
                      {t.quizCategory === 'second_year'
                        ? 'Second Year'
                        : t.quizCategory === 'first_year'
                          ? 'First Year'
                          : 'Category Pending'}{' '}
                      • R2: {t.progress}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleQualified(t)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-mono-tech font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                      qualified
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : 'bg-white/5 border-white/15 text-white/60 hover:bg-white/10'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{qualified ? 'Qualified' : 'Not Qualified'}</span>
                  </button>
                </div>
              );
            })}
            {filteredTeams.length === 0 && (
              <div className="py-8 text-center text-xs font-mono-tech text-white/45">
                No teams match your search.
              </div>
            )}
          </div>
        </section>

        {/* Right: Assigned Cards & Problems Table */}
        <section className="glass-panel rounded-3xl p-5 border border-white/15 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#ffd166]" />
              <h3 className="font-display text-2xl text-white tracking-wider">
                Problem Assignments ({assignments.length})
              </h3>
            </div>
            {assignments.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm('Clear all Round 3 card assignments?')) return;
                  try {
                    await clearAllRound3Assignments();
                    soundEngine.playClick();
                  } catch (err) {
                    onError(err instanceof Error ? err.message : 'Failed to clear assignments.');
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs text-rose-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          <div className="max-h-[420px] overflow-y-auto pr-1 space-y-2.5">
            {assignments.map((a) => {
              const prob = getRound3ProblemByNumber(a.assignedProblemNumber);
              return (
                <div
                  key={a.id}
                  className="p-3.5 rounded-2xl bg-black/45 border border-[#00f5d4]/30 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#00f5d4]/20 border border-[#00f5d4]/50 text-[10px] font-mono-tech font-bold text-[#00f5d4]">
                        CARD {String(a.selectedCardNumber).padStart(2, '0')}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#ff2a85]/20 border border-[#ff2a85]/50 text-[10px] font-mono-tech font-bold text-[#ff85bc]">
                        PROB #{a.assignedProblemNumber}
                      </span>
                      <span className="font-semibold text-sm text-white truncate">
                        {a.teamName}
                      </span>
                    </div>
                    <div className="text-xs text-white/75 mt-1 truncate">
                      {prob?.title ?? `Problem #${a.assignedProblemNumber}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteRound3Assignment(a.id);
                        soundEngine.playClick();
                      } catch (err) {
                        onError(err instanceof Error ? err.message : 'Failed to remove assignment.');
                      }
                    }}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer shrink-0"
                    title="Release Card Assignment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
            {assignments.length === 0 && (
              <div className="py-10 text-center text-xs font-mono-tech text-white/45">
                No cards claimed yet.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
