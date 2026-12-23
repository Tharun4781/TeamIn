import { useState, useRef, useEffect, useCallback } from 'react';
import type { EvaluationRecord, InstantScoreEntry } from '../types';

export type AutoSaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

interface UseEvaluationAutoSaveParams {
  assignmentId: string;
  evaluations: EvaluationRecord[];
  fallbackStudentIds: string[];
  onSaveBulkEvaluations: (
    assignmentId: string,
    records: Array<{ studentId: string; scores: Record<string, InstantScoreEntry>; absent?: boolean }>,
    options?: { silent?: boolean; actionLabel?: string }
  ) => Promise<void>;
}

/**
 * Shared debounced, revision-safe auto-save hook for rubric mark editing.
 * Prevents overwriting newer edits typed while an earlier save request is in flight.
 */
export function useEvaluationAutoSave({
  assignmentId,
  evaluations,
  fallbackStudentIds,
  onSaveBulkEvaluations,
}: UseEvaluationAutoSaveParams) {
  const [localEdits, setLocalEdits] = useState<Record<string, Record<string, InstantScoreEntry>>>({});
  const [rawDrafts, setRawDrafts] = useState<Record<string, string>>({});
  const [editRevision, setEditRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<AutoSaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState('');

  const localEditsRef = useRef<Record<string, Record<string, InstantScoreEntry>>>({});
  const editRevisionsRef = useRef<Record<string, number>>({});
  const inFlightSaveRef = useRef(false);
  const queuedSaveRef = useRef(false);
  const evaluationsRef = useRef(evaluations);
  const fallbackIdsRef = useRef(fallbackStudentIds);

  useEffect(() => {
    evaluationsRef.current = evaluations;
  }, [evaluations]);

  useEffect(() => {
    fallbackIdsRef.current = fallbackStudentIds;
  }, [fallbackStudentIds]);

  const dirtyStudentIds = Object.keys(localEdits);

  // Pure render-safe helper (reads props/state only)
  const getStudentEffectiveScores = (studentId: string): Record<string, InstantScoreEntry> => {
    const serverEv = evaluations.find(
      (e) => e.assignmentId === assignmentId && e.studentId === studentId
    );
    return {
      ...(serverEv?.scores || {}),
      ...(localEdits[studentId] || {}),
    };
  };

  // Event/effect-only helper (reads latest refs for rapid typing & async flush)
  const buildLatestEffectiveScores = useCallback(
    (
      studentId: string,
      pendingForStudent?: Record<string, InstantScoreEntry>
    ): Record<string, InstantScoreEntry> => {
      const serverEv = evaluationsRef.current.find(
        (e) => e.assignmentId === assignmentId && e.studentId === studentId
      );
      return {
        ...(serverEv?.scores || {}),
        ...(pendingForStudent ?? localEditsRef.current[studentId] ?? {}),
      };
    },
    [assignmentId]
  );

  const recordStudentEdit = useCallback(
    (
      studentId: string,
      mutate: (current: Record<string, InstantScoreEntry>) => Record<string, InstantScoreEntry>
    ) => {
      const prevMap = localEditsRef.current;
      const base = buildLatestEffectiveScores(studentId, prevMap[studentId]);
      const updated = mutate(base);
      const nextMap = { ...prevMap, [studentId]: updated };
      localEditsRef.current = nextMap;
      editRevisionsRef.current[studentId] = (editRevisionsRef.current[studentId] || 0) + 1;
      setLocalEdits(nextMap);
      setAutoSaveState('pending');
      setSaveErrorMsg('');
      setEditRevision((v) => v + 1);
    },
    [buildLatestEffectiveScores]
  );

  const flushEvaluations = useCallback(
    async function performFlush({
      silent = true,
      forceAll = false,
      actionLabel,
    }: { silent?: boolean; forceAll?: boolean; actionLabel?: string } = {}) {
      if (inFlightSaveRef.current) {
        queuedSaveRef.current = true;
        return;
      }

      const snapshotMap = localEditsRef.current;
      let targetIds = Object.keys(snapshotMap);
      if (targetIds.length === 0) {
        if (!forceAll) return;
        targetIds = fallbackIdsRef.current;
      }
      if (targetIds.length === 0) return;

      const sentRevisions: Record<string, number> = {};
      const records = targetIds.map((studentId) => {
        sentRevisions[studentId] = editRevisionsRef.current[studentId] || 0;
        return {
          studentId,
          scores: buildLatestEffectiveScores(studentId, snapshotMap[studentId]),
        };
      });

      inFlightSaveRef.current = true;
      setSaving(true);
      setAutoSaveState('saving');
      setSaveErrorMsg('');

      try {
        await onSaveBulkEvaluations(assignmentId, records, { silent, actionLabel });

        const remaining: Record<string, Record<string, InstantScoreEntry>> = {};
        for (const [sid, entries] of Object.entries(localEditsRef.current)) {
          const currentRev = editRevisionsRef.current[sid] || 0;
          if (!(sid in sentRevisions) || currentRev > sentRevisions[sid]) {
            remaining[sid] = entries;
          }
        }
        localEditsRef.current = remaining;
        setLocalEdits(remaining);

        if (Object.keys(remaining).length === 0) {
          setAutoSaveState('saved');
          setLastSavedAt(
            new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        } else {
          setAutoSaveState('pending');
          queuedSaveRef.current = true;
        }
      } catch (err: any) {
        setAutoSaveState('error');
        setSaveErrorMsg(err?.message || 'Could not save marks.');
      } finally {
        inFlightSaveRef.current = false;
        setSaving(false);
        if (queuedSaveRef.current) {
          queuedSaveRef.current = false;
          void performFlush({ silent: true });
        }
      }
    },
    [assignmentId, buildLatestEffectiveScores, onSaveBulkEvaluations]
  );

  // Debounced background save
  useEffect(() => {
    if (editRevision === 0 || Object.keys(localEditsRef.current).length === 0) return;
    const timer = setTimeout(() => {
      void flushEvaluations({ silent: true });
    }, 550);
    return () => clearTimeout(timer);
  }, [editRevision, flushEvaluations]);

  // Safety flush on unmount
  const flushOnUnmountRef = useRef(flushEvaluations);
  useEffect(() => {
    flushOnUnmountRef.current = flushEvaluations;
  }, [flushEvaluations]);

  useEffect(() => {
    return () => {
      if (Object.keys(localEditsRef.current).length > 0 && !inFlightSaveRef.current) {
        void flushOnUnmountRef.current({ silent: true });
      }
    };
  }, []);

  const handleMarkInputChange = (
    studentId: string,
    instantId: string,
    maxMarks: number,
    rawInput: string
  ) => {
    const cellKey = `${studentId}::${instantId}`;
    const trimmed = rawInput.trim();

    if (trimmed === '') {
      setRawDrafts((prev) => {
        if (!(cellKey in prev)) return prev;
        const copy = { ...prev };
        delete copy[cellKey];
        return copy;
      });
      recordStudentEdit(studentId, (base) => ({
        ...base,
        [instantId]: { marks: null, completed: false },
      }));
      return;
    }

    if (!/^\d*\.?\d*$/.test(trimmed)) return;

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) && trimmed !== '.') return;

    const clamped = Number.isFinite(parsed) ? Math.max(0, Math.min(maxMarks, parsed)) : null;

    if (
      trimmed.endsWith('.') ||
      (Number.isFinite(parsed) && parsed <= maxMarks && trimmed !== String(clamped))
    ) {
      setRawDrafts((prev) => ({ ...prev, [cellKey]: trimmed }));
    } else {
      setRawDrafts((prev) => {
        if (!(cellKey in prev)) return prev;
        const copy = { ...prev };
        delete copy[cellKey];
        return copy;
      });
    }

    if (clamped !== null) {
      recordStudentEdit(studentId, (base) => ({
        ...base,
        [instantId]: { marks: clamped, completed: true },
      }));
    }
  };

  const handleMarkInputBlur = (cellKey: string) => {
    setRawDrafts((prev) => {
      if (!(cellKey in prev)) return prev;
      const copy = { ...prev };
      delete copy[cellKey];
      return copy;
    });
  };

  const handleToggleCompleted = (studentId: string, instantId: string) => {
    recordStudentEdit(studentId, (base) => {
      const cur = base[instantId] || { marks: null, completed: false };
      const nextCompleted = !cur.completed;
      return {
        ...base,
        [instantId]: {
          marks: nextCompleted ? cur.marks : null,
          completed: nextCompleted,
        },
      };
    });
  };

  const applyBatchScores = useCallback(
    (scoresByStudentId: Record<string, Record<string, InstantScoreEntry>>) => {
      const entries = Object.entries(scoresByStudentId);
      if (entries.length === 0) return;

      const nextMap = { ...localEditsRef.current };
      const keysToClear = new Set<string>();

      for (const [studentId, nextScores] of entries) {
        const base = buildLatestEffectiveScores(studentId, nextMap[studentId]);
        nextMap[studentId] = { ...base, ...nextScores };
        editRevisionsRef.current[studentId] = (editRevisionsRef.current[studentId] || 0) + 1;
        for (const instantId of Object.keys(nextScores)) {
          keysToClear.add(`${studentId}::${instantId}`);
        }
      }

      if (keysToClear.size > 0) {
        setRawDrafts((prev) => {
          let changed = false;
          const copy = { ...prev };
          for (const k of keysToClear) {
            if (k in copy) {
              delete copy[k];
              changed = true;
            }
          }
          return changed ? copy : prev;
        });
      }

      localEditsRef.current = nextMap;
      setLocalEdits(nextMap);
      setAutoSaveState('pending');
      setSaveErrorMsg('');
      setEditRevision((v) => v + 1);
      // Tag next flush gently so audit log records split_applied
      void flushEvaluations({ silent: true, actionLabel: 'split_applied' });
    },
    [buildLatestEffectiveScores, flushEvaluations]
  );

  const flushIfDirty = async () => {
    if (Object.keys(localEditsRef.current).length > 0 && !inFlightSaveRef.current) {
      await flushEvaluations({ silent: true });
    }
  };

  return {
    localEdits,
    rawDrafts,
    saving,
    autoSaveState,
    lastSavedAt,
    saveErrorMsg,
    dirtyStudentIds,
    getStudentEffectiveScores,
    handleMarkInputChange,
    handleMarkInputBlur,
    handleToggleCompleted,
    applyBatchScores,
    flushEvaluations,
    flushIfDirty,
  };
}
