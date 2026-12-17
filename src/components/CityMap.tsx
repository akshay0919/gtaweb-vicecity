import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Shield,
  Puzzle,
  Eye,
  Terminal,
  Sparkles,
  Car,
  Radio,
  BrainCircuit,
  LockOpen,
  CheckCircle2,
  Lock,
  Crosshair,
  Zap,
  XCircle,
} from 'lucide-react';
import { BUILDINGS } from '../data/missions';
import {
  isMissionWrongLocked,
  PROGRESS_PER_MISSION,
  type BuildingMeta,
  type EventStatus,
  type MissionId,
  type MissionsMap,
} from '../types/game';
import { soundEngine } from '../utils/sound';

interface CityMapProps {
  missions: MissionsMap;
  eventStatus: EventStatus;
  onSelectBuilding: (building: BuildingMeta) => void;
}

const ACCENT_STYLES: Record<
  BuildingMeta['accentColor'],
  {
    border: string;
    glow: string;
    badge: string;
    text: string;
    bg: string;
    ring: string;
    dot: string;
  }
> = {
  cyan: {
    border: 'border-[#00f5d4]/80 hover:border-[#00f5d4]',
    glow: 'shadow-[0_0_20px_rgba(0,245,212,0.55)] hover:shadow-[0_0_32px_rgba(0,245,212,0.9)]',
    badge: 'bg-[#00f5d4]/20 text-[#00f5d4] border-[#00f5d4]/50',
    text: 'text-[#00f5d4]',
    bg: 'from-[#00f5d4]/30 to-[#06182c]/95',
    ring: 'border-[#00f5d4]',
    dot: 'bg-[#00f5d4]',
  },
  pink: {
    border: 'border-[#ff2a85]/80 hover:border-[#ff2a85]',
    glow: 'shadow-[0_0_20px_rgba(255,42,133,0.55)] hover:shadow-[0_0_32px_rgba(255,42,133,0.9)]',
    badge: 'bg-[#ff2a85]/20 text-[#ff66a8] border-[#ff2a85]/50',
    text: 'text-[#ff2a85]',
    bg: 'from-[#ff2a85]/30 to-[#1f0728]/95',
    ring: 'border-[#ff2a85]',
    dot: 'bg-[#ff2a85]',
  },
  sunset: {
    border: 'border-[#ff7b00]/80 hover:border-[#ff7b00]',
    glow: 'shadow-[0_0_20px_rgba(255,123,0,0.55)] hover:shadow-[0_0_32px_rgba(255,123,0,0.9)]',
    badge: 'bg-[#ff7b00]/20 text-[#ffb366] border-[#ff7b00]/50',
    text: 'text-[#ff7b00]',
    bg: 'from-[#ff7b00]/30 to-[#250e15]/95',
    ring: 'border-[#ff7b00]',
    dot: 'bg-[#ff7b00]',
  },
  purple: {
    border: 'border-[#9d4edd]/80 hover:border-[#c77dff]',
    glow: 'shadow-[0_0_20px_rgba(157,78,221,0.55)] hover:shadow-[0_0_32px_rgba(199,125,255,0.9)]',
    badge: 'bg-[#9d4edd]/20 text-[#d09eff] border-[#9d4edd]/50',
    text: 'text-[#c77dff]',
    bg: 'from-[#9d4edd]/30 to-[#14072c]/95',
    ring: 'border-[#c77dff]',
    dot: 'bg-[#c77dff]',
  },
  gold: {
    border: 'border-[#ffd166]/90 hover:border-[#ffd166]',
    glow: 'shadow-[0_0_26px_rgba(255,209,102,0.65)] hover:shadow-[0_0_40px_rgba(255,209,102,0.95)]',
    badge: 'bg-[#ffd166]/20 text-[#ffd166] border-[#ffd166]/60',
    text: 'text-[#ffd166]',
    bg: 'from-[#ffd166]/35 via-[#ff2a85]/25 to-[#190927]/95',
    ring: 'border-[#ffd166]',
    dot: 'bg-[#ffd166]',
  },
};

function renderBuildingIcon(id: BuildingMeta['id'], className = 'w-5 h-5') {
  switch (id) {
    case 'mission1':
      return <Shield className={className} />;
    case 'mission2':
      return <Puzzle className={className} />;
    case 'mission3':
      return <Eye className={className} />;
    case 'mission4':
      return <Terminal className={className} />;
    case 'mission5':
      return <Sparkles className={className} />;
    case 'mission6':
      return <Car className={className} />;
    case 'mission7':
      return <Radio className={className} />;
    case 'mission8':
      return <BrainCircuit className={className} />;
    case 'vault':
      return <LockOpen className={className} />;
  }
}

export const CityMap: React.FC<CityMapProps> = ({
  missions,
  eventStatus,
  onSelectBuilding,
}) => {
  const [hovered, setHovered] = useState<BuildingMeta | null>(null);
  const missionsLocked = eventStatus !== 'running';

  const isCompleted = (id: BuildingMeta['id']): boolean => {
    if (id === 'vault') return false;
    return missions[id as MissionId]?.completed ?? false;
  };

  const isWrong = (id: BuildingMeta['id']): boolean => {
    if (id === 'vault') return false;
    return isMissionWrongLocked(missions[id as MissionId], id as MissionId);
  };

  return (
    <div className="relative flex-1 min-w-0">
      {/* Desktop / Tablet Interactive GTA 6 Leonida Tactical Map */}
      <div
        className="hidden md:block relative w-full h-[640px] xl:h-[680px] rounded-3xl overflow-hidden glass-panel border border-[#00f5d4]/30 shadow-[0_25px_80px_rgba(0,0,0,0.8)]"
        style={{
          background:
            'radial-gradient(circle at 54% 50%, #06325e 0%, #031c3d 55%, #020d21 100%)',
        }}
      >
        {/* Subtle Tactical Radar Grid & Sonar Rings in Ocean Frame */}
        <svg
          viewBox="0 0 1200 700"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
        >
          <g stroke="rgba(0, 245, 212, 0.09)" strokeWidth="1">
            {Array.from({ length: 12 }, (_, i) => (
              <line key={`v-${i}`} x1={(i + 1) * 100} y1="0" x2={(i + 1) * 100} y2="700" />
            ))}
            {Array.from({ length: 7 }, (_, i) => (
              <line key={`h-${i}`} x1="0" y1={(i + 1) * 100} x2="1200" y2={(i + 1) * 100} />
            ))}
          </g>
          <circle
            cx="650"
            cy="350"
            r="230"
            fill="none"
            stroke="rgba(0, 245, 212, 0.14)"
            strokeDasharray="6 8"
          />
          <circle
            cx="650"
            cy="350"
            r="340"
            fill="none"
            stroke="rgba(255, 42, 133, 0.12)"
            strokeDasharray="4 10"
          />
        </svg>

        {/* Top-Left Tactical GPS Telemetry Pill */}
        <div className="absolute top-4 left-4 z-20 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-black/70 backdrop-blur-md border border-[#00f5d4]/30 text-xs shadow-lg">
          <Crosshair className="w-4 h-4 text-[#00f5d4] animate-spin" style={{ animationDuration: '12s' }} />
          <span className="font-mono-tech uppercase tracking-wider text-[#00f5d4] font-semibold">
            Leonida GPS
          </span>
          <span className="text-white/25">|</span>
          <span className="text-white/80">Click any target in any order</span>
        </div>

        {/* Left-Side Gamified Quick-Launch Mission Rail (xl+) */}
        <div className="hidden xl:flex flex-col gap-1.5 absolute left-4 top-16 bottom-4 w-52 z-20 overflow-y-auto pr-1">
          {BUILDINGS.map((b) => {
            const done = isCompleted(b.id);
            const style = ACCENT_STYLES[b.accentColor];
            const active = hovered?.id === b.id;
            return (
              <button
                key={`rail-${b.id}`}
                type="button"
                disabled={missionsLocked}
                onClick={() => {
                  if (missionsLocked) return;
                  soundEngine.playModalOpen();
                  onSelectBuilding(b);
                }}
                onMouseEnter={() => {
                  if (missionsLocked) return;
                  soundEngine.playMapBlip();
                  setHovered(b);
                }}
                onMouseLeave={() => setHovered(null)}
                className={`w-full text-left px-3 py-2 rounded-xl backdrop-blur-md border transition flex items-center justify-between gap-2 ${
                  active
                    ? `bg-black/85 ${style.border} ${style.glow} scale-[1.02]`
                    : done
                      ? 'bg-emerald-950/55 border-emerald-400/50 hover:bg-emerald-900/60'
                      : 'bg-black/60 border-white/10 hover:bg-black/80 hover:border-white/30'
                } ${missionsLocked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      done ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : style.dot
                    }`}
                  />
                  <div className="truncate">
                    <div className="text-xs font-bold text-white truncate">{b.buildingName}</div>
                    <div className="text-[10px] font-mono-tech text-white/55 truncate">
                      {b.number ? `M${b.number} • ${b.shortTag}` : 'FINAL EXTRACTION'}
                    </div>
                  </div>
                </div>
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <span className={`text-[10px] font-mono-tech ${style.text}`}>
                    {b.id === 'vault' ? 'END' : `+${PROGRESS_PER_MISSION}%`}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Aspect-Locked Leonida Archipelago Map Canvas + Pinned Blips */}
        <div className="relative h-full w-full flex items-center justify-center xl:pl-44">
          <div className="relative h-[96%] aspect-[4/5] max-w-full select-none">
            <img
              src="/assets/leonida-map.webp"
              alt="Leonida Vice City Tactical Map"
              className="w-full h-full object-contain rounded-2xl pointer-events-none"
              style={{
                maskImage:
                  'radial-gradient(ellipse 88% 92% at 50% 50%, black 72%, transparent 100%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 88% 92% at 50% 50%, black 72%, transparent 100%)',
                filter: 'contrast(1.06) saturate(1.12)',
              }}
            />

            {/* Building Target Blips Pinned Directly Over Map Coordinates */}
            {BUILDINGS.map((b) => {
              const done = isCompleted(b.id);
              const wrong = isWrong(b.id);
              const style = ACCENT_STYLES[b.accentColor];
              const isVault = b.id === 'vault';
              const isHovered = hovered?.id === b.id;

              return (
                <motion.button
                  key={b.id}
                  type="button"
                  disabled={missionsLocked}
                  onClick={() => {
                    if (missionsLocked) return;
                    soundEngine.playModalOpen();
                    onSelectBuilding(b);
                  }}
                  onMouseEnter={() => {
                    if (missionsLocked) return;
                    soundEngine.playMapBlip();
                    setHovered(b);
                  }}
                  onMouseLeave={() => setHovered(null)}
                  whileHover={missionsLocked ? undefined : { scale: 1.15 }}
                  whileTap={missionsLocked ? undefined : { scale: 0.94 }}
                  style={{
                    left: `${b.mapPosition.x}%`,
                    top: `${b.mapPosition.y}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 group focus:outline-none ${
                    missionsLocked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  {/* Animated Sonar Pulse on Active / Hovered Blips */}
                  {!missionsLocked && !done && !wrong && (
                    <span
                      className={`absolute inset-0 rounded-full border-2 ${style.ring} animate-sonar pointer-events-none`}
                    />
                  )}

                  {/* Circular Tactical Map Blip */}
                  <div
                    className={`relative flex items-center justify-center rounded-full bg-gradient-to-br ${style.bg} backdrop-blur-md border-2 transition-all duration-200 ${
                      isVault ? 'w-12 h-12 ring-2 ring-[#ffd166]/45' : 'w-10 h-10'
                    } ${
                      done
                        ? 'border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.75)]'
                        : wrong
                          ? 'border-rose-400 shadow-[0_0_18px_rgba(244,63,94,0.65)]'
                          : `${style.border} ${style.glow}`
                    } ${isHovered ? 'scale-110 ring-4 ring-white/25' : ''}`}
                  >
                    <div className={done ? 'text-emerald-300' : wrong ? 'text-rose-300' : style.text}>
                      {renderBuildingIcon(b.id, isVault ? 'w-5 h-5' : 'w-4 h-4')}
                    </div>

                    {/* Mission Number Badge */}
                    {b.number && (
                      <span
                        className={`absolute -top-2 -left-2 px-1.5 py-0.2 rounded-full text-[9px] font-mono-tech font-bold border ${style.badge} bg-[#060918]`}
                      >
                        M{b.number}
                      </span>
                    )}

                    {/* Completed Green Checkmark or Locked Wrong Mark */}
                    {done && (
                      <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-emerald-400 text-[#04120c] flex items-center justify-center shadow-[0_0_12px_rgba(52,211,153,0.9)] border border-[#060918]">
                        <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.7]" />
                      </span>
                    )}
                    {wrong && (
                      <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-[0_0_12px_rgba(244,63,94,0.9)] border border-[#060918]">
                        <XCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                      </span>
                    )}
                  </div>

                  {/* Compact Neon Name Pill Under Blip */}
                  <div
                    className={`mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide whitespace-nowrap border backdrop-blur-md transition ${
                      isHovered
                        ? 'bg-black/95 text-white border-white/40 shadow-lg'
                        : done
                          ? 'bg-emerald-950/85 text-emerald-200 border-emerald-400/50'
                          : wrong
                            ? 'bg-rose-950/85 text-rose-200 border-rose-400/50'
                            : 'bg-black/80 text-white/95 border-white/20'
                    }`}
                  >
                    {b.buildingName}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Floating Gamified Target Dossier Card on Hover */}
        {hovered && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="absolute bottom-4 right-4 w-80 lg:w-96 z-20 glass-panel-pink rounded-2xl p-4 pointer-events-none border border-[#ff2a85]/50 shadow-[0_12px_40px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] font-mono-tech uppercase tracking-widest text-[#00f5d4]">
                {hovered.district} • {hovered.category}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-white/10 text-[#ffd166]">
                <Zap className="w-3 h-3" />
                {isCompleted(hovered.id)
                  ? 'CORRECT • LOCKED'
                  : isWrong(hovered.id)
                    ? 'WRONG • LOCKED'
                    : hovered.id === 'vault'
                      ? 'CASH OUT'
                      : `+${PROGRESS_PER_MISSION}% VAULT`}
              </span>
            </div>
            <h3 className="font-display text-2xl text-white tracking-wider">
              {hovered.buildingName === hovered.missionTitle
                ? hovered.missionTitle
                : `${hovered.buildingName} — ${hovered.missionTitle}`}
            </h3>
            <p className="text-xs text-white/80 mt-1 leading-relaxed">{hovered.description}</p>
          </motion.div>
        )}

        {/* Standby / Paused / Ended Lock Overlay */}
        {missionsLocked && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070312]/72 backdrop-blur-[3px] p-6">
            <div className="max-w-md w-full glass-panel-pink rounded-3xl p-6 sm:p-8 text-center border border-[#ff2a85]/50 shadow-[0_0_50px_rgba(255,42,133,0.3)]">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 mb-4">
                <Lock className="w-7 h-7" />
              </div>
              <p className="text-xs font-mono-tech uppercase tracking-[0.25em] text-[#00f5d4]">
                {eventStatus === 'paused'
                  ? 'Heist Temporarily Paused'
                  : eventStatus === 'ended'
                    ? 'Command Transmission Ended'
                    : 'Crew Briefing Standby'}
              </p>
              <h3 className="font-display text-4xl text-white tracking-wider mt-1">
                {eventStatus === 'paused'
                  ? 'Timer Paused by Admin'
                  : eventStatus === 'ended'
                    ? 'Round 2 has ended.'
                    : 'Waiting for Admin Start'}
              </h3>
              <p className="mt-2.5 text-sm text-white/80 leading-relaxed">
                {eventStatus === 'paused'
                  ? 'The organizer has paused the countdown timer. Stand by—missions will resume automatically once Admin unpauses.'
                  : eventStatus === 'ended'
                    ? 'Mission interactions and heist submissions are now locked by the countdown / organizer.'
                    : 'Your crew is checked in! All 8 Leonida missions and the synchronized countdown timer will unlock automatically the instant the Admin starts Round 2.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Mobile & Compact Grid View (< md) */}
      <div className="md:hidden space-y-3 mt-2">
        {missionsLocked && (
          <div className="glass-panel-pink rounded-2xl p-4 text-center border border-amber-400/40">
            <div className="inline-flex items-center gap-2 text-amber-300 font-mono-tech text-xs uppercase tracking-widest mb-1">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {eventStatus === 'paused'
                  ? 'Heist Paused'
                  : eventStatus === 'ended'
                    ? 'Round 2 has ended.'
                    : 'Standby Mode'}
              </span>
            </div>
            <p className="text-xs text-white/80">
              {eventStatus === 'paused'
                ? 'Timer paused by Admin. Missions will resume automatically when unpaused.'
                : eventStatus === 'ended'
                  ? 'Mission interactions and submissions are now locked.'
                  : 'Waiting for Admin to start the heist. Missions & timer will unlock automatically.'}
            </p>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {BUILDINGS.map((b) => {
            const done = isCompleted(b.id);
            const wrong = isWrong(b.id);
            const style = ACCENT_STYLES[b.accentColor];
            return (
              <button
                key={b.id}
                type="button"
                disabled={missionsLocked}
                onClick={() => {
                  if (missionsLocked) return;
                  soundEngine.playModalOpen();
                  onSelectBuilding(b);
                }}
                className={`relative text-left p-4 rounded-2xl bg-gradient-to-br ${style.bg} border ${
                  done ? 'border-emerald-400/75' : wrong ? 'border-rose-400/75' : style.border
                } ${style.glow} transition ${
                  missionsLocked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center ${
                        done ? 'text-emerald-400' : wrong ? 'text-rose-400' : style.text
                      }`}
                    >
                      {renderBuildingIcon(b.id, 'w-6 h-6')}
                    </div>
                    <div>
                      <div className="text-[10px] font-mono-tech uppercase tracking-widest text-white/60">
                        {b.number ? `Mission ${b.number}` : 'Extraction'} • {b.district}
                      </div>
                      <h3 className="font-display text-2xl text-white tracking-wider leading-tight">
                        {b.buildingName}
                      </h3>
                    </div>
                  </div>

                  {done ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  ) : wrong ? (
                    <XCircle className="w-6 h-6 text-rose-400 shrink-0" />
                  ) : (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${style.badge}`}>
                      {b.shortTag}
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-xs text-white/75 leading-relaxed">{b.description}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
