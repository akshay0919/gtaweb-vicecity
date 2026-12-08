import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { soundEngine } from '../../utils/sound';
import { loadMissionDraft, saveMissionDraft } from '../../services/teamService';

interface MissionProps {
  teamId: string;
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

const RUBRIC_CHECKS = [
  { id: 'role', label: 'Defines AI Role / Persona (e.g., Senior Architect)', regex: /\b(act as|role|architect|engineer|developer|expert)\b/i },
  { id: 'modules', label: 'Mentions Core Modules (Auth, Attendance, Grades, Courses)', regex: /\b(auth|login|attendance|grade|course|student|faculty|admin|role)\b/i },
  { id: 'stack', label: 'Specifies Tech Stack or Database Schema', regex: /\b(react|node|sql|postgres|mongo|supabase|api|rest|schema|database|table)\b/i },
  { id: 'constraints', label: 'Includes Validation, Security, or Output Format', regex: /\b(validat|security|error|responsive|json|format|constraint|clean|test)\b/i },
];

export const Mission5AIStudio: React.FC<MissionProps> = ({
  teamId,
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { prompt?: string } | null) ?? {};
  const [promptText, setPromptText] = useState<string>(() => {
    if (saved.prompt) return saved.prompt;
    return loadMissionDraft<string>(teamId, 'mission5') ?? '';
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Autosave draft on change
  useEffect(() => {
    saveMissionDraft(teamId, 'mission5', promptText);
  }, [teamId, promptText]);

  const wordCount = promptText.trim() ? promptText.trim().split(/\s+/).length : 0;
  const matchedChecks = RUBRIC_CHECKS.filter((c) => c.regex.test(promptText));

  const handleSubmit = async () => {
    if (promptText.trim().length < 60) {
      soundEngine.playError();
      setError('Write a detailed engineering prompt (at least 60 characters) for evaluation.');
      return;
    }

    setSubmitting(true);
    try {
      await onComplete(
        {
          prompt: promptText.trim(),
          wordCount,
          rubricHits: matchedChecks.map((c) => c.id),
        },
        100
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 space-y-3">
        <div className="rounded-2xl bg-black/50 border border-[#ff2a85]/40 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono-tech uppercase tracking-widest text-[#ff2a85] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Prompt Target: Student Management System
            </span>
            <span className="text-xs font-mono-tech text-white/60">
              {promptText.length} chars • {wordCount} words • Autosaved
            </span>
          </div>

          <textarea
            value={promptText}
            onChange={(e) => {
              setError(null);
              setPromptText(e.target.value);
            }}
            rows={10}
            placeholder="Write a structured, high-precision prompt instructing an AI to generate a production-ready Student Management System..."
            className="w-full p-4 rounded-xl bg-[#070312] border border-white/15 text-sm text-white placeholder-white/35 focus:outline-none focus:border-[#ff2a85] leading-relaxed"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Prompt Quality Checklist */}
      <div className="lg:col-span-4 flex flex-col justify-between gap-4">
        <div className="rounded-2xl bg-black/45 border border-white/10 p-4 space-y-3">
          <h4 className="font-display text-2xl tracking-wider text-white">
            Judge Evaluation Rubric
          </h4>
          <p className="text-xs text-white/65">
            Your prompt is saved directly to Supabase for manual judge scoring. Strong prompts
            cover:
          </p>

          <div className="space-y-2.5 pt-1">
            {RUBRIC_CHECKS.map((item) => {
              const hit = item.regex.test(promptText);
              return (
                <div
                  key={item.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs transition ${
                    hit
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-white/60'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      hit ? 'text-emerald-400' : 'text-white/25'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full vice-btn-primary py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
        >
          {submitting
            ? 'SAVING PROMPT...'
            : alreadyCompleted
              ? 'UPDATE PROMPT'
              : 'SUBMIT TO AI STUDIO'}
        </button>
      </div>
    </div>
  );
};
