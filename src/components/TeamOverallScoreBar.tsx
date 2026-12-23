import React, { useState } from 'react';
import { Split, Users } from 'lucide-react';
import type { Assignment, InstantScoreEntry } from '../types';
import { buildTeamOverallScoreDistribution, round2 } from '../../shared/grading.js';

interface TeamOverallScoreBarProps {
  assignment: Assignment;
  memberIds: string[];
  compact?: boolean;
  onApplyBatchScores: (scoresByStudentId: Record<string, Record<string, InstantScoreEntry>>) => void;
}

/**
 * Allows faculty to enter one overall team score out of 100 and either split it
 * equally across all team members (default: X ÷ N) or assign the same mark to each member.
 * Rubric instants are filled proportionally and stay individually editable afterwards.
 */
export const TeamOverallScoreBar: React.FC<TeamOverallScoreBarProps> = ({
  assignment,
  memberIds,
  compact = false,
  onApplyBatchScores,
}) => {
  const [scoreInput, setScoreInput] = useState('');
  const [mode, setMode] = useState<'split' | 'same'>('split');

  const memberCount = memberIds.length;
  const trimmed = scoreInput.trim();
  const parsed = trimmed === '' ? NaN : Number(trimmed);
  const isValid = Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 && memberCount > 0;

  const preview = isValid
    ? buildTeamOverallScoreDistribution(assignment, memberIds, parsed, mode)
    : null;

  const handleApply = () => {
    if (!isValid || !preview) return;
    onApplyBatchScores(preview.memberScoresById);
  };

  const handleInputChange = (raw: string) => {
    const val = raw.trim();
    if (val === '' || (/^\d*\.?\d*$/.test(val) && Number(val) <= 100)) {
      setScoreInput(val);
    }
  };

  return (
    <div
      className={`border border-slate-200 bg-slate-50/90 rounded-lg ${
        compact ? 'p-3 space-y-2' : 'px-4 py-2.5 flex flex-wrap items-center justify-between gap-3'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
          {mode === 'split' ? <Split className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
          <span>Overall Team Score (/100)</span>
        </span>

        <div
          className="inline-flex items-center bg-white border border-slate-300 rounded overflow-hidden text-[11px]"
          role="group"
          aria-label="Team score distribution mode"
        >
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`px-2 py-1 font-medium transition-colors ${
              mode === 'split' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Divide overall mark equally across all team members"
          >
            Split (÷{memberCount})
          </button>
          <button
            type="button"
            onClick={() => setMode('same')}
            className={`px-2 py-1 font-medium border-l border-slate-300 transition-colors ${
              mode === 'same' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Give the same mark out of 100 to every team member"
          >
            Same Each
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1">
          <input
            type="text"
            inputMode="decimal"
            value={scoreInput}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApply();
              }
            }}
            placeholder="0–100"
            aria-label="Overall team mark out of 100"
            disabled={memberCount === 0}
            className="w-16 px-2 py-1 text-center text-xs font-mono tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
          />
          <span className="text-[11px] font-mono text-slate-500">/100</span>
        </div>

        <button
          type="button"
          disabled={!isValid}
          onClick={handleApply}
          className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {mode === 'split' ? 'Split & Fill' : 'Apply to All'}
        </button>

        {preview && (
          <span className="text-[11px] font-mono text-slate-600 tabular-nums">
            → {preview.perStudentScore}/100 each (sum {preview.expectedTeamTotal}
            {mode === 'same' ? `/${round2(memberCount * 100)}` : ''})
          </span>
        )}
      </div>
    </div>
  );
};
