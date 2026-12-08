import React, { useState } from 'react';
import { AlertCircle, Camera } from 'lucide-react';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

export const Mission3DetectiveOffice: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved =
    (initialAnswer as { guards?: string; carColor?: string; bagColor?: string; plate?: string } | null) ??
    {};
  const [guards, setGuards] = useState(saved.guards ?? '');
  const [carColor, setCarColor] = useState(saved.carColor ?? '');
  const [bagColor, setBagColor] = useState(saved.bagColor ?? '');
  const [plate, setPlate] = useState(saved.plate ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!guards || !carColor || !bagColor || !plate.trim()) {
      soundEngine.playError();
      setError('Answer all 4 surveillance questions from the CCTV footage.');
      return;
    }

    const ok =
      guards === '3' &&
      carColor.toLowerCase() === 'pink' &&
      bagColor.toLowerCase() === 'cyan' &&
      plate.trim().toUpperCase() === 'VICE-84';

    if (!ok) {
      soundEngine.playError();
      setError('One or more observation details do not match the CCTV frame. Inspect closely!');
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({ guards, carColor, bagColor, plate: plate.trim().toUpperCase() }, 100);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Detailed Vice City CCTV Surveillance Scene */}
      <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-[#ff7b00]/45 bg-[#080312] shadow-[0_0_35px_rgba(255,123,0,0.2)]">
        <div className="flex items-center justify-between px-4 py-2 bg-black/70 border-b border-white/10 text-xs font-mono-tech">
          <span className="flex items-center gap-2 text-rose-400">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            REC • CAM-04 OCEAN VAULT ALLEY
          </span>
          <span className="text-white/60 flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" /> 23:42:18
          </span>
        </div>

        <svg viewBox="0 0 720 380" className="w-full h-auto block">
          <defs>
            <linearGradient id="cctvSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#16072b" />
              <stop offset="65%" stopColor="#3b1254" />
              <stop offset="100%" stopColor="#ff7b00" stopOpacity="0.4" />
            </linearGradient>
            <linearGradient id="pinkCoupe" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ff2a85" />
              <stop offset="100%" stopColor="#ff6bb5" />
            </linearGradient>
          </defs>

          {/* Night Skyline & Street */}
          <rect width="720" height="380" fill="url(#cctvSky)" />
          <rect x="0" y="245" width="720" height="135" fill="#130d21" />
          <line x1="0" y1="245" x2="720" y2="245" stroke="#ff7b00" strokeWidth="2" opacity="0.6" />

          {/* Vault Building */}
          <rect x="35" y="75" width="215" height="175" fill="#1d1133" stroke="#9d4edd" strokeWidth="2" />
          <rect x="65" y="105" width="155" height="32" rx="4" fill="#090414" stroke="#00f5d4" />
          <text x="142" y="126" textAnchor="middle" fill="#00f5d4" fontSize="14" fontWeight="700" letterSpacing="2">
            VICE BANK
          </text>
          {/* Vault Steel Door */}
          <rect x="108" y="155" width="68" height="95" rx="4" fill="#2c2445" stroke="#ffd166" strokeWidth="2" />
          <circle cx="142" cy="202" r="15" fill="none" stroke="#ffd166" strokeWidth="3" />

          {/* Two CCTV Security Domes */}
          <g>
            <circle cx="45" cy="82" r="7" fill="#222" stroke="#fff" strokeWidth="1" />
            <circle cx="45" cy="84" r="3" fill="#ff2a85" />
            <circle cx="240" cy="82" r="7" fill="#222" stroke="#fff" strokeWidth="1" />
            <circle cx="240" cy="84" r="3" fill="#ff2a85" />
          </g>

          {/* 3 Security Guards clearly visible */}
          {[
            { x: 280, y: 205 },
            { x: 345, y: 212 },
            { x: 645, y: 206 },
          ].map((g, idx) => (
            <g key={idx} transform={`translate(${g.x}, ${g.y})`}>
              {/* Head + Cap */}
              <circle cx="0" cy="-24" r="10" fill="#f3c6a5" />
              <path d="M-11,-28 L11,-28 L8,-36 L-8,-36 Z" fill="#1f2937" />
              {/* Tactical Vest Body */}
              <rect x="-12" y="-12" width="24" height="34" rx="5" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
              <rect x="-8" y="-8" width="16" height="6" fill="#ffd166" opacity="0.8" />
              {/* Legs */}
              <rect x="-10" y="22" width="8" height="24" rx="2" fill="#0f172a" />
              <rect x="2" y="22" width="8" height="24" rx="2" fill="#0f172a" />
            </g>
          ))}

          {/* Neon Pink Getaway Sports Car */}
          <g transform="translate(400, 215)">
            {/* Shadow */}
            <ellipse cx="105" cy="68" rx="108" ry="12" fill="rgba(0,0,0,0.65)" />
            {/* Car Body */}
            <path
              d="M10,42 L25,18 L72,4 L145,4 L188,24 L205,42 L205,58 L8,58 Z"
              fill="url(#pinkCoupe)"
              stroke="#fff"
              strokeWidth="1.5"
            />
            {/* Windshield */}
            <polygon points="75,9 140,9 170,24 55,24" fill="#091529" stroke="#00f5d4" strokeWidth="1.5" />
            {/* Wheels */}
            <circle cx="48" cy="58" r="16" fill="#111" stroke="#cbd5e1" strokeWidth="3" />
            <circle cx="48" cy="58" r="6" fill="#ff2a85" />
            <circle cx="162" cy="58" r="16" fill="#111" stroke="#cbd5e1" strokeWidth="3" />
            <circle cx="162" cy="58" r="6" fill="#ff2a85" />
            {/* License Plate */}
            <rect x="75" y="37" width="66" height="17" rx="3" fill="#0b0518" stroke="#ffd166" strokeWidth="1.5" />
            <text x="108" y="49" textAnchor="middle" fill="#ffd166" fontSize="11" fontWeight="700" fontFamily="monospace">
              VICE-84
            </text>
          </g>

          {/* Cyan Heist Duffel Bag next to Car */}
          <g transform="translate(362, 260)">
            <rect x="0" y="6" width="44" height="24" rx="7" fill="#00f5d4" stroke="#ffffff" strokeWidth="1.8" />
            <path d="M12,6 Q22,-4 32,6" fill="none" stroke="#00f5d4" strokeWidth="3" />
            <rect x="16" y="13" width="12" height="5" rx="2" fill="#072227" />
          </g>

          {/* Street Dashed Line */}
          <line x1="20" y1="332" x2="700" y2="332" stroke="#ffd166" strokeWidth="3" strokeDasharray="24 18" opacity="0.55" />
        </svg>
      </div>

      {/* Right: Observation Questions */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-black/45 border border-white/10 p-4 space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-white/70 mb-2">
              1. How many guards are visible in the frame?
            </label>
            <div className="grid grid-cols-4 gap-2">
              {['1', '2', '3', '4'].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setError(null);
                    setGuards(num);
                  }}
                  className={`py-2.5 rounded-xl border font-mono-tech font-bold cursor-pointer ${
                    guards === num
                      ? 'bg-[#ff7b00]/25 border-[#ff7b00] text-white'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-white/70 mb-2">
              2. What color is the getaway vehicle?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['Pink', 'Blue', 'Orange', 'Black'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setError(null);
                    setCarColor(col);
                  }}
                  className={`py-2.5 rounded-xl border text-sm font-medium cursor-pointer ${
                    carColor === col
                      ? 'bg-[#ff2a85]/25 border-[#ff2a85] text-white'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-white/70 mb-2">
              3. What color is the loot duffel bag?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['Red', 'Cyan', 'Yellow', 'Green'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setError(null);
                    setBagColor(col);
                  }}
                  className={`py-2.5 rounded-xl border text-sm font-medium cursor-pointer ${
                    bagColor === col
                      ? 'bg-[#00f5d4]/25 border-[#00f5d4] text-white'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-white/70 mb-2">
              4. Enter the getaway car license plate:
            </label>
            <input
              type="text"
              value={plate}
              onChange={(e) => {
                setError(null);
                setPlate(e.target.value);
              }}
              placeholder="e.g. VICE-00"
              className="w-full px-4 py-2.5 rounded-xl bg-black/60 border border-white/20 text-white font-mono-tech uppercase focus:outline-none focus:border-[#ff7b00]"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full vice-btn-primary py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'VERIFYING INTEL...' : alreadyCompleted ? 'RE-SUBMIT INTEL' : 'CONFIRM SURVEILLANCE'}
        </button>
      </div>
    </div>
  );
};
