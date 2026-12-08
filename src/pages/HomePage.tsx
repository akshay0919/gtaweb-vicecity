import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Music, Play, Volume2, VolumeX } from 'lucide-react';
import { ViceBackdrop } from '../components/ViceBackdrop';
import { soundEngine } from '../utils/sound';
import { useGame } from '../context/GameContext';

const AMBIENT_PARTICLES = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${7 + ((i * 7) % 86)}%`,
  delay: (i % 5) * 0.65,
  duration: 5.5 + (i % 4) * 1.4,
  size: i % 3 === 0 ? 4 : 2.5,
  color: i % 2 === 0 ? '#ff2a85' : '#00f5d4',
}));

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { team, soundEnabled, musicEnabled, toggleSound, toggleMusic } = useGame();
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowIntro(false);
    }, 1850);
    return () => window.clearTimeout(timer);
  }, []);

  const handleEnter = () => {
    soundEngine.playClick();
    if (team) {
      navigate(team.submitted ? '/result' : '/dashboard');
    } else {
      navigate('/login');
    }
  };

  const titleReady = !showIntro;

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-hidden">
      <ViceBackdrop intense variant="home" />

      {/* Floating Vice City Neon Embers */}
      <div className="fixed inset-0 z-[1] pointer-events-none overflow-hidden">
        {AMBIENT_PARTICLES.map((p) => (
          <motion.span
            key={p.id}
            initial={{ y: '105vh', opacity: 0 }}
            animate={{ y: '-10vh', opacity: [0, 0.75, 0] }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: 'linear',
            }}
            style={{
              left: p.left,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              boxShadow: `0 0 10px ${p.color}`,
            }}
            className="absolute rounded-full"
          />
        ))}
      </div>

      {/* GTA VI Motion Intro Overlay */}
      <AnimatePresence>
        {showIntro && (
          <motion.div
            key="gta-motion-intro"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.65, ease: 'easeInOut' }}
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playIntroSwell();
              setShowIntro(false);
            }}
            className="fixed inset-0 z-50 bg-[#05020d] flex flex-col items-center justify-center px-6 text-center cursor-pointer select-none"
          >
            <motion.p
              initial={{ opacity: 0, letterSpacing: '0.5em' }}
              animate={{ opacity: 1, letterSpacing: '0.32em' }}
              transition={{ duration: 0.55 }}
              className="text-[11px] sm:text-xs font-mono-tech uppercase text-[#00f5d4] mb-3"
            >
              AWS Presents
            </motion.p>

            {/* Expanding Neon Laser Line */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="w-64 sm:w-96 h-[2px] bg-gradient-to-r from-transparent via-[#ff2a85] to-transparent shadow-[0_0_24px_#ff2a85] mb-5"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.85, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2, ease: 'easeOut' }}
              className="font-gta text-5xl sm:text-7xl gta-text-outline tracking-tight"
            >
              Grand Tech Ai
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.55 }}
              className="mt-2 font-display text-xl sm:text-2xl tracking-[0.28em] text-[#ffd166] neon-text-sunset uppercase"
            >
              Vice City Heist
            </motion.div>

            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.45, delay: 0.15, ease: 'easeInOut' }}
              className="mt-8 w-44 h-1 rounded-full bg-gradient-to-r from-[#ff2a85] via-[#ff7b00] to-[#00f5d4] origin-left"
            />

            <span className="mt-3 text-[10px] font-mono-tech uppercase tracking-widest text-white/40">
              Click anywhere to skip
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Game-Menu Telemetry Header */}
      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={titleReady ? { opacity: 1, y: 0 } : { opacity: 0, y: -16 }}
        transition={{ duration: 0.45, delay: 0.1 }}
        className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 flex flex-wrap items-center justify-end gap-3"
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleMusic}
            aria-label="Toggle GTA VI theme music"
            className={`flex items-center gap-2 px-3 py-2 rounded-xl glass-panel border transition cursor-pointer text-[11px] font-mono-tech uppercase tracking-wider ${
              soundEnabled && musicEnabled
                ? 'border-[#ff2a85]/50 text-[#ff85bc] shadow-[0_0_16px_rgba(255,42,133,0.28)]'
                : 'border-white/15 text-white/55 hover:text-white'
            }`}
            title={musicEnabled ? 'Pause GTA VI Theme Music' : 'Play GTA VI Theme Music'}
          >
            <Music className={`w-3.5 h-3.5 ${soundEnabled && musicEnabled ? 'animate-pulse text-[#00f5d4]' : ''}`} />
            <span className="hidden sm:inline">
              {soundEnabled && musicEnabled ? 'GTA VI Theme • On' : 'Theme Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label="Toggle sound effects"
            className="p-2.5 rounded-xl glass-panel text-white/80 hover:text-[#00f5d4] transition cursor-pointer"
            title={soundEnabled ? 'Mute Synth FX' : 'Enable Synth FX'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </motion.header>

      {/* Main Hero Area: Staggered Title Reveal, Enter Button Anchored Bottom Right */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col justify-between">
        <div className="flex-1 flex items-center">
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left w-full lg:w-auto">
            {/* GTA VI Emblem Lockup */}
            <div className="relative flex items-center justify-center w-[300px] sm:w-[400px] h-[230px] sm:h-[290px] select-none">
              <motion.svg
                viewBox="0 0 420 300"
                initial={{ opacity: 0, scale: 0.76, rotate: -3 }}
                animate={
                  titleReady
                    ? { opacity: 1, scale: 1, rotate: 0 }
                    : { opacity: 0, scale: 0.76, rotate: -3 }
                }
                transition={{ type: 'spring', stiffness: 190, damping: 18, delay: 0.05 }}
                className="absolute inset-0 w-full h-full drop-shadow-[0_14px_45px_rgba(255,42,133,0.6)]"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="viSunsetFill" x1="0%" y1="0%" x2="40%" y2="100%">
                    <stop offset="0%" stopColor="#3b4cc0" />
                    <stop offset="28%" stopColor="#9d4edd" />
                    <stop offset="60%" stopColor="#ff2a85" />
                    <stop offset="86%" stopColor="#ff7b00" />
                    <stop offset="100%" stopColor="#ffd166" />
                  </linearGradient>
                  <linearGradient id="viStrokeGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ffd166" />
                    <stop offset="50%" stopColor="#ff7b00" />
                    <stop offset="100%" stopColor="#ff2a85" />
                  </linearGradient>
                  <clipPath id="viClip">
                    <polygon points="18,24 102,24 150,185 198,24 276,24 176,282 122,282" />
                    <rect x="292" y="24" width="96" height="258" />
                  </clipPath>
                </defs>

                <polygon
                  points="18,24 102,24 150,185 198,24 276,24 176,282 122,282"
                  fill="url(#viSunsetFill)"
                  stroke="#3d0854"
                  strokeWidth="14"
                  strokeLinejoin="miter"
                />
                <rect
                  x="292"
                  y="24"
                  width="96"
                  height="258"
                  fill="url(#viSunsetFill)"
                  stroke="#3d0854"
                  strokeWidth="14"
                />

                <polygon
                  points="23,29 98,29 150,196 202,29 271,29 173,276 125,276"
                  fill="none"
                  stroke="url(#viStrokeGold)"
                  strokeWidth="4"
                />
                <rect
                  x="296"
                  y="29"
                  width="88"
                  height="248"
                  fill="none"
                  stroke="url(#viStrokeGold)"
                  strokeWidth="4"
                />

                <g clipPath="url(#viClip)" opacity="0.24" fill="#1e0638">
                  <path d="M55,95 Q95,55 140,85 Q100,80 65,105 Z" />
                  <path d="M50,105 Q35,55 15,65 Q45,82 55,110 Z" />
                  <path d="M355,90 Q315,52 282,82 Q318,78 350,100 Z" />
                  <path d="M352,95 Q388,58 405,82 Q378,86 355,105 Z" />
                </g>
              </motion.svg>

              {/* Stacked Staggered Word Slam */}
              <h1 className="relative z-10 flex flex-col items-center justify-center leading-[0.84] font-gta">
                {[
                  { word: 'Grand', delay: 0.16, extra: '' },
                  { word: 'Tech', delay: 0.27, extra: '-mt-1 sm:-mt-2' },
                  { word: 'Ai', delay: 0.38, extra: '-mt-1 sm:-mt-2' },
                ].map((item) => (
                  <motion.span
                    key={item.word}
                    initial={{ opacity: 0, y: 24, scale: 1.15 }}
                    animate={
                      titleReady
                        ? { opacity: 1, y: 0, scale: 1 }
                        : { opacity: 0, y: 24, scale: 1.15 }
                    }
                    transition={{ type: 'spring', stiffness: 240, damping: 20, delay: item.delay }}
                    className={`text-6xl sm:text-8xl gta-text-outline tracking-tight ${item.extra}`}
                  >
                    {item.word}
                  </motion.span>
                ))}
              </h1>
            </div>

            <motion.div
              initial={{ opacity: 0, x: -28 }}
              animate={titleReady ? { opacity: 1, x: 0 } : { opacity: 0, x: -28 }}
              transition={{ duration: 0.45, delay: 0.48 }}
              className="mt-1 px-7 py-2 rounded-xl glass-panel-pink inline-block transform -skew-x-6"
            >
              <p className="font-display text-2xl sm:text-4xl tracking-[0.18em] text-[#00f5d4] neon-text-cyan skew-x-6 uppercase">
                VICE CITY HEIST
              </p>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={titleReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
              transition={{ duration: 0.45, delay: 0.58 }}
              className="mt-4 max-w-lg text-sm sm:text-base text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] leading-relaxed"
            >
              Infiltrate 8 Leonida districts in any order. Debug precincts, crack pirate radio
              ciphers, expose AI hallucinations, and raid the Final Vault before the clock hits zero.
            </motion.p>
          </div>
        </div>

        {/* Bottom-Right ENTER Action Area */}
        <motion.div
          initial={{ opacity: 0, x: 32 }}
          animate={titleReady ? { opacity: 1, x: 0 } : { opacity: 0, x: 32 }}
          transition={{ duration: 0.5, delay: 0.65, ease: 'easeOut' }}
          className="mt-6 flex flex-wrap items-center justify-center sm:justify-end gap-4"
        >
          {team && (
            <div className="px-4 py-3 rounded-xl glass-panel text-left">
              <div className="text-[10px] font-mono-tech uppercase text-[#00f5d4]">
                Active Crew
              </div>
              <div className="font-display text-xl text-white leading-none">{team.name}</div>
            </div>
          )}

          <motion.button
            type="button"
            onClick={handleEnter}
            onMouseEnter={() => soundEngine.playHover()}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.96 }}
            animate={{
              boxShadow: [
                '0 0 26px rgba(255,42,133,0.55)',
                '0 0 42px rgba(255,123,0,0.75)',
                '0 0 26px rgba(255,42,133,0.55)',
              ],
            }}
            transition={{
              boxShadow: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
            }}
            className="game-bevel vice-btn-primary px-12 sm:px-14 py-4 sm:py-5 font-display text-3xl sm:text-4xl tracking-[0.16em] text-white flex items-center gap-3.5 cursor-pointer"
          >
            <Play className="w-7 h-7 fill-white" />
            <span>{team ? 'RESUME HEIST' : 'ENTER'}</span>
          </motion.button>
        </motion.div>
      </main>

      {/* Bottom Game-Menu Strip */}
      <motion.footer
        initial={{ opacity: 0, y: 14 }}
        animate={titleReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
        transition={{ duration: 0.45, delay: 0.72 }}
        className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-4"
      >
        <div className="glass-panel rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-white/70 uppercase tracking-wider">
          <span>[ENTER] Deploy Crew</span>
          <span className="hidden sm:inline text-[#ff2a85]">•</span>
          <span>Non-Linear Open Map</span>
          <span className="hidden sm:inline text-[#00f5d4]">•</span>
          <span>Grand Tech Ai • Vice City Syndicate</span>
        </div>
      </motion.footer>
    </div>
  );
};
