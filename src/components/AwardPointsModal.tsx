import React, { useState, useEffect } from 'react';
import { X, Award, Sparkles } from 'lucide-react';
import type { PointCategory } from '../types';
import { useApp } from '../context/AppContext';

export const AwardPointsModal: React.FC = () => {
  const { 
    teams, 
    allUsers, 
    awardPoints, 
    isAwardPointsModalOpen, 
    closeAwardPointsModal, 
    awardPointsTarget 
  } = useApp();

  const [targetType, setTargetType] = useState<'STUDENT' | 'TEAM'>('TEAM');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [pointsAmount, setPointsAmount] = useState<number>(25);
  const [category, setCategory] = useState<PointCategory>('Innovation');
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (awardPointsTarget) {
      setTargetType(awardPointsTarget.type);
      setSelectedTargetId(awardPointsTarget.id);
    } else {
      setTargetType('TEAM');
      setSelectedTargetId(teams[0]?.id || '');
    }
  }, [awardPointsTarget, teams]);

  if (!isAwardPointsModalOpen) return null;

  const categories: PointCategory[] = [
    'Innovation',
    'Collaboration',
    'Code Quality',
    'Sprint Presentation',
    'Peer Mentorship',
    'Architecture Excellence',
  ];

  const presetPoints = [10, 25, 50, 75, 100];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetId || pointsAmount <= 0) return;

    awardPoints(
      targetType,
      selectedTargetId,
      pointsAmount,
      category,
      note.trim()
    );

    closeAwardPointsModal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000000] w-full max-w-lg">
        
        {/* Header */}
        <div className="bg-[#C084FC] border-b-3 border-black p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-black stroke-[2.5]" />
            <h2 className="font-black text-lg text-black uppercase tracking-tight">
              Award Classroom Points
            </h2>
          </div>
          <button
            onClick={closeAwardPointsModal}
            className="p-1 bg-white border-2 border-black hover:bg-neutral-100 transition-all shadow-[2px_2px_0px_0px_#000000]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          
          {/* Target Type Toggle */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1.5">
              Award Recipient Scope
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTargetType('TEAM');
                  setSelectedTargetId(teams[0]?.id || '');
                }}
                className={`py-2 px-3 font-mono text-xs font-bold border-2 border-black transition-all ${
                  targetType === 'TEAM'
                    ? 'bg-[#FFE600] shadow-[2px_2px_0px_0px_#000000]'
                    : 'bg-white hover:bg-neutral-100'
                }`}
              >
                Entire Team
              </button>
              <button
                type="button"
                onClick={() => {
                  setTargetType('STUDENT');
                  const firstStudent = allUsers.find((u) => u.role === 'STUDENT');
                  setSelectedTargetId(firstStudent?.id || '');
                }}
                className={`py-2 px-3 font-mono text-xs font-bold border-2 border-black transition-all ${
                  targetType === 'STUDENT'
                    ? 'bg-[#A3E635] shadow-[2px_2px_0px_0px_#000000]'
                    : 'bg-white hover:bg-neutral-100'
                }`}
              >
                Individual Student
              </button>
            </div>
          </div>

          {/* Target Select */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Select {targetType === 'TEAM' ? 'Team' : 'Student'} *
            </label>
            <select
              value={selectedTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              className="w-full font-mono text-xs font-bold p-2.5 bg-[#FAF7F2] border-2 border-black shadow-[2px_2px_0px_0px_#000000]"
            >
              {targetType === 'TEAM'
                ? teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} (Current: {team.points} pts)
                    </option>
                  ))
                : allUsers
                    .filter((u) => u.role === 'STUDENT')
                    .map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name} (@{student.handle}) - {student.teamName || 'Solo'} (Current: {student.points} pts)
                      </option>
                    ))}
            </select>
          </div>

          {/* Points Amount & Preset Chips */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-mono text-xs font-bold text-black uppercase">
                Points to Grant *
              </label>
              <span className="font-mono text-xs font-black bg-[#FFE600] px-2 py-0.5 border border-black">
                +{pointsAmount} pts
              </span>
            </div>

            <div className="flex items-center gap-1.5 mb-2 flex-wrap">
              {presetPoints.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPointsAmount(p)}
                  className={`px-3 py-1 font-mono text-xs font-bold border-2 border-black transition-all ${
                    pointsAmount === p
                      ? 'bg-black text-[#FFE600] shadow-[1.5px_1.5px_0px_0px_#000000]'
                      : 'bg-white hover:bg-[#FFE600]'
                  }`}
                >
                  +{p}
                </button>
              ))}
            </div>

            <input
              type="number"
              min="1"
              max="500"
              value={pointsAmount}
              onChange={(e) => setPointsAmount(Number(e.target.value))}
              className="w-full font-mono text-sm font-bold p-2 bg-[#FAF7F2] border-2 border-black"
            />
          </div>

          {/* Category Selector */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1.5">
              Category
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`p-2 text-left font-mono text-xs font-bold border-2 border-black transition-all ${
                    category === cat
                      ? 'bg-[#C084FC] text-black shadow-[2px_2px_0px_0px_#000000]'
                      : 'bg-[#FAF7F2] hover:bg-neutral-200 text-neutral-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Commendation Note */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Commendation Note / Public Feedback
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Exceptional lock-free concurrency ring buffer design during Sprint 3 demo."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full text-xs font-medium p-2 bg-[#FAF7F2] border-2 border-black focus:outline-none focus:bg-white resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t-2 border-black flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeAwardPointsModal}
              className="px-4 py-2 font-mono text-xs font-bold border-2 border-black hover:bg-neutral-100 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 font-mono text-xs font-bold bg-[#C084FC] hover:bg-purple-300 text-black border-2 border-black shadow-[3px_3px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>Award Points Now</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
