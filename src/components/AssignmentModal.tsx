import React, { useState } from 'react';
import { X, Plus, Trash2, Scale, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { Assignment, Classroom, MarkingInstant } from '../types';
import { getAssignmentTotalWeightage } from '../../shared/grading.js';

interface AssignmentModalProps {
  classes: Classroom[];
  assignmentToEdit: Assignment | null;
  defaultClassId?: string;
  onSave: (payload: {
    id?: string;
    classId: string;
    title: string;
    description: string;
    dueDate: string;
    allowMediaSubmission: boolean;
    instants: MarkingInstant[];
  }) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_INSTANTS: MarkingInstant[] = [
  { id: 'inst-idea', name: 'Idea', maxMarks: 10, weightage: 25, order: 1 },
  { id: 'inst-approach', name: 'Approach', maxMarks: 10, weightage: 25, order: 2 },
  { id: 'inst-execution', name: 'Execution', maxMarks: 10, weightage: 30, order: 3 },
  { id: 'inst-presentation', name: 'Presentation', maxMarks: 10, weightage: 20, order: 4 },
];

export const AssignmentModal: React.FC<AssignmentModalProps> = ({
  classes,
  assignmentToEdit,
  defaultClassId,
  onSave,
  onClose,
}) => {
  const [classId, setClassId] = useState(
    assignmentToEdit?.classId || defaultClassId || classes[0]?.id || ''
  );
  const [title, setTitle] = useState(assignmentToEdit?.title || '');
  const [description, setDescription] = useState(assignmentToEdit?.description || '');
  const [dueDate, setDueDate] = useState(assignmentToEdit?.dueDate || '');
  const [allowMediaSubmission, setAllowMediaSubmission] = useState(
    assignmentToEdit?.allowMediaSubmission ?? true
  );
  const [instants, setInstants] = useState<MarkingInstant[]>(() =>
    assignmentToEdit?.instants?.length
      ? assignmentToEdit.instants
      : DEFAULT_INSTANTS.map((d) => ({ ...d, id: `inst-${Date.now()}-${d.order}` }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const totalWeightage = getAssignmentTotalWeightage({ instants });
  const isWeightValid = Math.abs(totalWeightage - 100) <= 0.05 && instants.length > 0;

  const handleAddInstant = () => {
    setInstants((prev) => [
      ...prev,
      {
        id: `inst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        maxMarks: 10,
        weightage: 0,
        order: prev.length + 1,
      },
    ]);
  };

  const handleUpdateInstant = (idx: number, field: keyof MarkingInstant, value: string | number) => {
    setInstants((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveInstant = (idx: number) => {
    if (instants.length <= 1) return;
    setInstants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAutoBalance = () => {
    if (instants.length === 0) return;
    const base = Math.floor((100 / instants.length) * 100) / 100;
    const remainder = Math.round((100 - base * instants.length) * 100) / 100;
    setInstants((prev) =>
      prev.map((inst, i) => ({
        ...inst,
        weightage: i === 0 ? Math.round((base + remainder) * 100) / 100 : base,
      }))
    );
  };

  const applyPreset = (preset: '4-stage' | '3-stage') => {
    const ts = Date.now();
    if (preset === '4-stage') {
      setInstants([
        { id: `inst-${ts}-1`, name: 'Idea', maxMarks: 10, weightage: 25, order: 1 },
        { id: `inst-${ts}-2`, name: 'Approach', maxMarks: 10, weightage: 25, order: 2 },
        { id: `inst-${ts}-3`, name: 'Execution', maxMarks: 10, weightage: 30, order: 3 },
        { id: `inst-${ts}-4`, name: 'Presentation', maxMarks: 10, weightage: 20, order: 4 },
      ]);
    } else {
      setInstants([
        { id: `inst-${ts}-1`, name: 'Idea', maxMarks: 10, weightage: 30, order: 1 },
        { id: `inst-${ts}-2`, name: 'Approach', maxMarks: 10, weightage: 30, order: 2 },
        { id: `inst-${ts}-3`, name: 'Execution', maxMarks: 10, weightage: 40, order: 3 },
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!classId) {
      setError('Please select a target class.');
      return;
    }
    if (!title.trim()) {
      setError('Assignment title is required.');
      return;
    }
    if (instants.some((i) => !i.name.trim() || Number(i.maxMarks) <= 0)) {
      setError('Every marking instant must have a name and max marks greater than 0.');
      return;
    }
    if (!isWeightValid) {
      setError(`Total weightage across marking instants must equal 100% (currently ${totalWeightage}%).`);
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: assignmentToEdit?.id,
        classId,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        allowMediaSubmission,
        instants: instants.map((inst, idx) => ({
          id: inst.id,
          name: inst.name.trim(),
          maxMarks: Number(inst.maxMarks),
          weightage: Number(inst.weightage),
          order: idx + 1,
        })),
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save assignment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {assignmentToEdit ? 'Edit Assignment & Rubric' : 'Create Class Assignment'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Assign separately to a class with weighted marking instants (total weightage = 100%).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Class *
              </label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Assignment Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Assignment 3 — System Prototype & Final Presentation"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Instructions & Deliverables
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Specify submission requirements, hardware demo rules, or slide deck guidelines..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 select-none cursor-pointer">
            <input
              type="checkbox"
              checked={allowMediaSubmission}
              onChange={(e) => setAllowMediaSubmission(e.target.checked)}
              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            <span>Allow students to upload project media/files (Videos, PDFs, Slides, Images)</span>
          </label>

          {/* Marking Instants & Weightages Section */}
          <div className="border border-slate-200 rounded-md bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                  Marking Instants & Weightages
                </h3>
                <p className="text-[11px] text-slate-500">
                  Define separate grading milestones. Team total = sum of each member&apos;s weighted marks.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('3-stage')}
                  className="px-2 py-1 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-100 rounded text-slate-700"
                >
                  3-Stage Preset
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('4-stage')}
                  className="px-2 py-1 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-100 rounded text-slate-700"
                >
                  4-Stage Preset
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-medium text-slate-500">
                <div className="col-span-5">Marking Instant Name</div>
                <div className="col-span-3">Max Marks</div>
                <div className="col-span-3">Weightage (%)</div>
                <div className="col-span-1 text-right"></div>
              </div>

              {instants.map((inst, idx) => (
                <div key={inst.id} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-5">
                    <input
                      type="text"
                      value={inst.name}
                      onChange={(e) => handleUpdateInstant(idx, 'name', e.target.value)}
                      placeholder="e.g., Idea, Presentation"
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      step="1"
                      value={inst.maxMarks}
                      onChange={(e) => handleUpdateInstant(idx, 'maxMarks', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                    />
                  </div>
                  <div className="col-span-3">
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={inst.weightage}
                        onChange={(e) => handleUpdateInstant(idx, 'weightage', Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 pr-6 text-sm font-mono tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                        %
                      </span>
                    </div>
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={instants.length <= 1}
                      onClick={() => handleRemoveInstant(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      title="Remove instant"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddInstant}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 rounded text-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Marking Instant</span>
                </button>
                <button
                  type="button"
                  onClick={handleAutoBalance}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 rounded text-slate-700"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Auto-Balance to 100%</span>
                </button>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-medium border ${
                  isWeightValid
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {isWeightValid ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                <span>Total Weightage: {totalWeightage}% / 100%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !isWeightValid}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : assignmentToEdit ? 'Save Assignment Changes' : 'Publish Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
