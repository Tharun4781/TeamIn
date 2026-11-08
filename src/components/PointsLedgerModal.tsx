import React, { useState } from 'react';
import { X, Award, Calendar } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const PointsLedgerModal: React.FC = () => {
  const { ledger, isLedgerModalOpen, closeLedgerModal, ledgerFilterTargetId, allUsers, teams } = useApp();
  const [filterType, setFilterType] = useState<'ALL' | 'TEAMS' | 'STUDENTS'>('ALL');

  if (!isLedgerModalOpen) return null;

  // Filter entries
  let filtered = ledger;
  if (ledgerFilterTargetId) {
    filtered = filtered.filter((entry) => entry.targetId === ledgerFilterTargetId);
  } else if (filterType === 'TEAMS') {
    filtered = filtered.filter((entry) => entry.targetType === 'TEAM');
  } else if (filterType === 'STUDENTS') {
    filtered = filtered.filter((entry) => entry.targetType === 'STUDENT');
  }

  const targetedEntity = ledgerFilterTargetId
    ? allUsers.find((u) => u.id === ledgerFilterTargetId)?.name ||
      teams.find((t) => t.id === ledgerFilterTargetId)?.name
    : null;

  const totalPointsInLedger = filtered.reduce((acc, e) => acc + e.points, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000000] w-full max-w-xl max-h-[85vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#FFE600] border-b-3 border-black p-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-black stroke-[2.5]" />
            <div>
              <h2 className="font-black text-lg text-black uppercase tracking-tight leading-tight">
                Points Ledger & Evaluation Audit
              </h2>
              <p className="text-[11px] font-mono font-bold text-neutral-700">
                {targetedEntity ? `Target: ${targetedEntity}` : 'Official Classroom Point Awards Log'}
              </p>
            </div>
          </div>
          <button
            onClick={closeLedgerModal}
            className="p-1 bg-white border-2 border-black hover:bg-neutral-100 transition-all shadow-[2px_2px_0px_0px_#000000]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        {!ledgerFilterTargetId && (
          <div className="p-3 bg-[#FAF7F2] border-b-2 border-black flex items-center justify-between shrink-0">
            <div className="flex items-center gap-1.5">
              {(['ALL', 'TEAMS', 'STUDENTS'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setFilterType(type)}
                  className={`px-2.5 py-1 font-mono text-xs font-bold border transition-all ${
                    filterType === type
                      ? 'bg-black text-white border-black shadow-[1.5px_1.5px_0px_0px_#000000]'
                      : 'bg-white border-black hover:bg-neutral-100 text-black'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <div className="font-mono text-xs font-black bg-[#A3E635] px-2 py-0.5 border border-black">
              Total: +{totalPointsInLedger} pts
            </div>
          </div>
        )}

        {/* Entries List */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
          {filtered.length === 0 ? (
            <div className="text-center p-8 font-mono text-xs text-neutral-500">
              No point awards recorded in this ledger yet.
            </div>
          ) : (
            filtered.map((entry) => (
              <div
                key={entry.id}
                className="p-3.5 bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000000] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black bg-[#C084FC] text-black px-2 py-0.5 border border-black">
                      +{entry.points} pts
                    </span>
                    <span className="font-extrabold text-sm text-black">
                      {entry.targetName}
                    </span>
                    <span className="font-mono text-[10px] bg-neutral-100 px-1.5 py-0.2 border border-black text-neutral-600">
                      {entry.targetType}
                    </span>
                  </div>

                  <span className="font-mono text-[11px] font-bold text-neutral-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {entry.timestamp}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-bold bg-[#A3E635] px-1.5 py-0.2 border border-black">
                    {entry.category}
                  </span>
                  <span className="font-mono text-[11px] text-purple-900 font-bold">
                    by {entry.awardedBy}
                  </span>
                </div>

                <p className="text-xs text-neutral-800 font-medium bg-[#FAF7F2] p-2 border border-black italic">
                  "{entry.note}"
                </p>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-[#FAF7F2] border-t-2 border-black text-right shrink-0">
          <button
            onClick={closeLedgerModal}
            className="px-4 py-1.5 font-mono text-xs font-bold bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
