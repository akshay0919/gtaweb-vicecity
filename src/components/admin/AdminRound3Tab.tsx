import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { getRound3ProblemByNumber, ROUND3_CARD_COUNT } from '../../data/round3Problems';
import {
  clearAllRound3Assignments,
  deleteRound3Assignment,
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

  const assignmentByTeam = useMemo(() => {
    const map = new Map<string, Round3Assignment>();
    assignments.forEach((a) => map.set(a.teamId, a));
    return map;
  }, [assignments]);

  const assignmentByCard = useMemo(() => {
    const map = new Map<number, Round3Assignment>();
    assignments.forEach((a) => map.set(a.selectedCardNumber, a));
    return map;
  }, [assignments]);

  const cardNumbers = useMemo(
    () => Array.from({ length: ROUND3_CARD_COUNT }, (_, idx) => idx + 1),
    []
  );

  const qualifiedTeams = useMemo(
    () => teams.filter((t) => Boolean(t.round3Qualified)),
    [teams]
  );

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...teams]
      .filter((t) => (t.name ?? '').toLowerCase().includes(q))
      .sort((a, b) => {
        const qa = a.round3Qualified ? 1 : 0;
        const qb = b.round3Qualified ? 1 : 0;
        if (qb !== qa) return qb - qa;
        return b.progress - a.progress;
      });
  }, [teams, search]);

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

  const isLocked = round3Config.status === 'locked';

  return (
    <div className="space-y-6">
      {/* Round 3 Command Bar */}
      <section className="glass-panel-pink rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#ffd166]/40">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#ffd166] to-[#ff7b00] flex items-center justify-center text-[#050914] shadow-[0_0_20px_rgba(255,209,102,0.4)]">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech font-bold uppercase border ${
                isLocked
                  ? 'bg-white/10 text-white/70 border-white/25'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
              }`}
            >
              ROUND 3: {isLocked ? 'LOCKED' : 'UNLOCKED & LIVE'}
            </span>
            <p className="text-xs text-white/75 mt-1">
              {qualifiedTeams.length} qualified teams • {assignments.length} assigned •{' '}
              {ROUND3_CARD_COUNT - assignments.length} cards available
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isLocked ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusToggle('unlocked')}
              className="vice-btn-cyan px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>Unlock Round 3</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusToggle('locked')}
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Lock Round 3</span>
            </button>
          )}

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
              className="px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs text-rose-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset All Assignments</span>
            </button>
          )}
        </div>
      </section>

      {/* Card Availability Status Grid (01..15) */}
      <section className="glass-panel rounded-3xl p-5 border border-white/15 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="font-display text-2xl text-white tracking-wider">
              Challenge Card Availability (01 – 15)
            </h3>
            <p className="text-xs text-white/60">
              Live status of which card numbers are still available and which have been assigned.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono-tech">
            <span className="inline-flex items-center gap-1.5 text-[#00f5d4]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00f5d4]" /> Available (
              {ROUND3_CARD_COUNT - assignments.length})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#ff85bc]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff2a85]" /> Assigned (
              {assignments.length})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
          {cardNumbers.map((num) => {
            const claim = assignmentByCard.get(num);
            const prob = claim ? getRound3ProblemByNumber(claim.assignedProblemNumber) : null;
            return (
              <div
                key={num}
                className={`rounded-2xl p-3 border flex flex-col justify-between gap-2 ${
                  claim
                    ? 'bg-[#ff2a85]/15 border-[#ff2a85]/55'
                    : 'bg-black/45 border-[#00f5d4]/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-2xl text-white leading-none">
                    {String(num).padStart(2, '0')}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono-tech font-bold uppercase ${
                      claim
                        ? 'bg-[#ff2a85]/25 text-[#ff85bc]'
                        : 'bg-[#00f5d4]/15 text-[#00f5d4]'
                    }`}
                  >
                    {claim ? claim.assignedProblemId : 'OPEN'}
                  </span>
                </div>
                {claim ? (
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-white font-semibold truncate" title={prob?.title}>
                      {claim.teamName}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteRound3Assignment(claim.id);
                          soundEngine.playClick();
                        } catch (err) {
                          onError(
                            err instanceof Error ? err.message : 'Failed to release card.'
                          );
                        }
                      }}
                      className="text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                      title="Release card"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="text-[11px] font-mono-tech text-white/45">Available</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Qualified Teams & Selection Status Table */}
      <section className="glass-panel rounded-3xl overflow-hidden border border-white/15">
        <div className="p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#00f5d4]" />
            <div>
              <h3 className="font-display text-2xl text-white tracking-wider leading-none">
                Qualified Teams & Selection Status
              </h3>
              <p className="text-xs text-white/60 mt-1">
                Qualify Round 2 crews for Round 3 and monitor their card & problem assignments.
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team..."
              className="pl-9 pr-3 py-2 rounded-xl bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-[#00f5d4]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-black/50 border-b border-white/10 text-[11px] font-mono-tech uppercase tracking-wider text-white/60">
                <th className="py-3.5 px-4">Team Name</th>
                <th className="py-3.5 px-4">Round 2 Progress</th>
                <th className="py-3.5 px-4">Round 3 Access</th>
                <th className="py-3.5 px-4">Selected Card</th>
                <th className="py-3.5 px-4">Assigned Problem ID</th>
                <th className="py-3.5 px-4">Selection Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-sm">
              {filteredTeams.map((t) => {
                const qualified = Boolean(t.round3Qualified);
                const claim = assignmentByTeam.get(t.id);
                const prob = claim ? getRound3ProblemByNumber(claim.assignedProblemNumber) : null;
                return (
                  <tr key={t.id} className="hover:bg-white/5 transition">
                    <td className="py-3.5 px-4 font-semibold text-white">{t.name}</td>
                    <td className="py-3.5 px-4 font-mono-tech text-xs text-white/75">
                      {t.progress}% ({t.missionsCompleted}/8)
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleQualified(t)}
                        className={`px-3 py-1 rounded-xl border text-xs font-mono-tech font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          qualified
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                            : 'bg-white/5 border-white/15 text-white/55 hover:bg-white/10'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{qualified ? 'Qualified' : 'Not Qualified'}</span>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono-tech font-bold text-[#00f5d4]">
                      {claim ? `Card #${String(claim.selectedCardNumber).padStart(2, '0')}` : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      {claim ? (
                        <div>
                          <span className="px-2 py-0.5 rounded bg-[#ff2a85]/20 border border-[#ff2a85]/45 text-xs font-mono-tech font-bold text-[#ff85bc]">
                            {claim.assignedProblemId}
                          </span>
                          <div className="text-xs text-white/70 mt-0.5">
                            {prob?.title ?? ''}
                          </div>
                        </div>
                      ) : (
                        <span className="text-white/40 font-mono-tech text-xs">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono-tech">
                      {claim ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selected ({new Date(claim.createdAt).toLocaleTimeString()})
                        </span>
                      ) : qualified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-300">
                          <Clock className="w-3.5 h-3.5" />
                          Pending Selection
                        </span>
                      ) : (
                        <span className="text-white/40">Ineligible</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {claim && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteRound3Assignment(claim.id);
                              soundEngine.playClick();
                            } catch (err) {
                              onError(
                                err instanceof Error
                                  ? err.message
                                  : 'Failed to release card assignment.'
                              );
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-300 cursor-pointer"
                          title="Release assigned card"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredTeams.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-white/45 text-sm">
                    No teams registered yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
