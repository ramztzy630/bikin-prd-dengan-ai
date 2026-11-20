'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Users,
  Layers,
  HelpCircle,
  AlertCircle,
  RefreshCw,
  ClipboardList,
  History,
  AlertTriangle,
} from 'lucide-react';
import type { Plan, PlanSummary } from '@/lib/types/api';
import { ApiClientError } from '@/lib/api/client';
import {
  listPlans,
  getPlanVersion,
  generatePlan,
  formatPlanDate,
  formatPlanErrorMessage,
} from '@/lib/api/plans';
import { LoadingState, ErrorState, NotFoundState, EmptyState } from '@/components/ui';

interface PlanViewProps {
  projectId?: string;
  onNotFound?: () => void;
}

interface PlanFetchError {
  code?: string;
  message: string;
  requestId?: string;
}

export function PlanView({ projectId, onNotFound }: PlanViewProps) {
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [currentPlan, setCurrentPlan] = useState<Plan | null>(null);
  const [cachedPlans, setCachedPlans] = useState<Record<number, Plan>>({});

  const [loading, setLoading] = useState(true);
  const [loadingVersion, setLoadingVersion] = useState(false);
  const [fetchError, setFetchError] = useState<PlanFetchError | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [instructions, setInstructions] = useState('');
  const [generating, setGenerating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const loadVersion = useCallback(
    async (version: number, currentCache: Record<number, Plan>) => {
      if (!projectId) return;

      if (currentCache[version]) {
        setCurrentPlan(currentCache[version]);
        setSelectedVersion(version);
        return;
      }

      setLoadingVersion(true);
      try {
        const data = await getPlanVersion(projectId, version);
        setCachedPlans((prev) => ({ ...prev, [version]: data.plan }));
        setCurrentPlan(data.plan);
        setSelectedVersion(version);
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          if (err.status === 404 || err.code === 'NOT_FOUND') {
            setNotFound(true);
            onNotFound?.();
            return;
          }
        }
        setGenerateError(formatPlanErrorMessage(err));
      } finally {
        setLoadingVersion(false);
      }
    },
    [projectId, onNotFound]
  );

  const fetchPlans = useCallback(async () => {
    if (!projectId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setFetchError(null);
    setNotFound(false);

    try {
      const data = await listPlans(projectId);
      const list = data.plans || [];
      setPlans(list);

      if (list.length === 0) {
        setCurrentPlan(null);
        setSelectedVersion(null);
        setLoading(false);
      } else {
        const latestVersion = list[0].version;
        setSelectedVersion(latestVersion);
        try {
          const planData = await getPlanVersion(projectId, latestVersion);
          setCachedPlans((prev) => ({ ...prev, [latestVersion]: planData.plan }));
          setCurrentPlan(planData.plan);
        } catch (err: unknown) {
          if (err instanceof ApiClientError) {
            if (err.status === 404 || err.code === 'NOT_FOUND') {
              setNotFound(true);
              onNotFound?.();
              return;
            }
          }
          setFetchError({
            code: err instanceof ApiClientError ? err.code : 'INTERNAL_ERROR',
            message: formatPlanErrorMessage(err),
            requestId: err instanceof ApiClientError ? err.requestId : undefined,
          });
        } finally {
          setLoading(false);
        }
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === 'NOT_FOUND') {
          setNotFound(true);
          onNotFound?.();
          return;
        }
        if (err.status === 401 || err.code === 'UNAUTHORIZED') {
          return;
        }
        setFetchError({
          code: err.code,
          message: err.message || 'Terjadi kesalahan. Coba lagi.',
          requestId: err.requestId,
        });
      } else {
        setFetchError({
          code: 'INTERNAL_ERROR',
          message: 'Terjadi kesalahan. Coba lagi.',
        });
      }
      setLoading(false);
    }
  }, [projectId, onNotFound]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  async function handleSelectVersion(version: number) {
    if (version === selectedVersion || loadingVersion || generating) return;
    await loadVersion(version, cachedPlans);
  }

  async function handleGenerate() {
    if (!projectId || generating) return;

    setGenerating(true);
    setValidationError(null);
    setGenerateError(null);

    try {
      const data = await generatePlan(projectId, instructions);
      const newPlan = data.plan;
      const newSummary: PlanSummary = {
        id: newPlan.id,
        project_id: newPlan.project_id,
        user_id: newPlan.user_id,
        version: newPlan.version,
        created_at: newPlan.created_at,
      };

      setPlans((prev) => [
        newSummary,
        ...prev.filter((p) => p.version !== newPlan.version),
      ]);
      setCurrentPlan(newPlan);
      setSelectedVersion(newPlan.version);
      setCachedPlans((prev) => ({ ...prev, [newPlan.version]: newPlan }));
      setInstructions('');
      setValidationError(null);
      setGenerateError(null);
    } catch (err: unknown) {
      if (
        err instanceof ApiClientError ||
        (err && typeof err === 'object' && 'code' in err)
      ) {
        const apiErr = err as ApiClientError;
        if (apiErr.code === 'NOT_FOUND' || apiErr.status === 404) {
          setNotFound(true);
          onNotFound?.();
          return;
        }
        if (apiErr.code === 'VALIDATION_ERROR' || apiErr.status === 422) {
          let msg = 'Instruksi tidak valid.';
          if (
            apiErr.details &&
            apiErr.details.length > 0 &&
            apiErr.details[0]?.message
          ) {
            msg = apiErr.details[0].message;
          } else if (apiErr.message) {
            msg = apiErr.message;
          }
          setValidationError(msg);
          return;
        }
      }
      const msg = formatPlanErrorMessage(err);
      setGenerateError(msg);
    } finally {
      setGenerating(false);
    }
  }

  if (notFound) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <NotFoundState
          title="Project not found"
          message="This project does not exist or you do not have permission to view it."
          backHref="/dashboard"
          backLabel="Back to projects"
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <LoadingState message="Memuat plan…" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="space-y-4">
          <ErrorState
            title={fetchError.code ? `Error: ${fetchError.code}` : 'Terjadi kesalahan'}
            message={fetchError.message}
            onRetry={fetchPlans}
          />
          {fetchError.requestId && (
            <p className="text-center text-xs font-mono text-slate-500">
              Request ID: {fetchError.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  const generatorCard = (
    <div className="p-4 sm:p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-brand-orange" />
            <span>
              {plans.length === 0 ? 'Generate Plan Pertama' : 'Generate Versi Plan Baru'}
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            AI akan menyusun plan dari ide dan riwayat percakapan proyek.
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="plan-instructions-input"
          className="text-xs font-medium text-slate-300"
        >
          Instruksi tambahan (opsional)
        </label>
        <textarea
          id="plan-instructions-input"
          value={instructions}
          onChange={(e) => {
            setInstructions(e.target.value);
            if (validationError) setValidationError(null);
          }}
          disabled={generating}
          placeholder="Tuliskan fokus khusus untuk plan ini (1–4000 karakter, opsional)..."
          rows={2}
          maxLength={4000}
          className={`w-full rounded-lg bg-canvas-surface border px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 transition-colors resize-y min-h-[64px] ${
            validationError
              ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
              : 'border-canvas-border focus:border-brand-orange focus:ring-brand-orange'
          }`}
        />
        {validationError && (
          <p className="text-xs text-red-400 mt-1" role="alert">
            {validationError}
          </p>
        )}
      </div>

      {generateError && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-start space-x-2"
        >
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{generateError}</span>
        </div>
      )}

      {generating && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-lg bg-brand-orange-muted border border-brand-orange/30 text-xs text-brand-orange flex items-center space-x-2"
        >
          <RefreshCw className="w-4 h-4 animate-spin text-brand-orange shrink-0" />
          <span>Sedang menyusun plan… bisa memakan waktu sampai 1–2 menit.</span>
        </div>
      )}

      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold bg-brand-orange hover:bg-brand-orange/90 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors min-h-[44px]"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {generating
              ? 'Sedang Menyusun…'
              : plans.length === 0
              ? 'Generate Plan Pertama'
              : 'Generate New Version'}
          </span>
        </button>
      </div>
    </div>
  );

  if (plans.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6">
        <EmptyState
          icon={ClipboardList}
          title="Belum ada plan"
          description="Belum ada plan. Generate plan pertama dari ide dan percakapanmu."
        />
        <div className="max-w-2xl mx-auto">{generatorCard}</div>
      </div>
    );
  }

  const content = currentPlan?.content;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-8">
      {/* Version list strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-canvas-border">
        <div className="flex items-center space-x-2">
          <History className="w-4 h-4 text-brand-orange shrink-0" />
          <span className="text-xs font-semibold text-slate-300">Daftar Versi:</span>
        </div>
        <div
          className="flex flex-wrap items-center gap-2 overflow-x-auto py-1"
          role="group"
          aria-label="Daftar versi plan"
        >
          {plans.map((p) => {
            const isSelected = p.version === selectedVersion;
            return (
              <button
                key={p.version}
                type="button"
                onClick={() => handleSelectVersion(p.version)}
                disabled={loadingVersion || generating}
                className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors min-h-[36px] ${
                  isSelected
                    ? 'bg-brand-orange text-white font-bold shadow-sm'
                    : 'bg-canvas-card border border-canvas-border text-slate-300 hover:text-white hover:border-slate-600'
                }`}
                aria-pressed={isSelected}
              >
                <span>Versi {p.version}</span>
                <span className="text-[10px] opacity-80">
                  ({formatPlanDate(p.created_at)})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Generator Section */}
      {generatorCard}

      {/* Version Loading State */}
      {loadingVersion && (
        <div className="py-12 flex justify-center">
          <LoadingState message="Memuat versi plan…" />
        </div>
      )}

      {/* Rendered Plan Content */}
      {!loadingVersion && currentPlan && content && (
        <>
          {/* Plan Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-canvas-border">
            <div className="space-y-1">
              <div className="flex items-center space-x-3">
                <h2 className="text-xl sm:text-2xl font-bold text-white">
                  {content.title}
                </h2>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-brand-orange-muted text-brand-orange border border-brand-orange/40 font-semibold">
                  Version {currentPlan.version}
                </span>
              </div>
              <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
                {content.summary}
              </p>
            </div>
          </div>

          {/* Goals & Non-goals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Goals */}
            <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Goals</span>
              </h3>
              <ul className="space-y-2 text-xs text-slate-300">
                {(content.goals ?? []).map((g, i) => (
                  <li key={i} className="flex items-start space-x-2">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span className="leading-relaxed">{g}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Non-goals */}
            <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <XCircle className="w-4 h-4 text-rose-400" />
                <span>Non-Goals</span>
              </h3>
              <ul className="space-y-2 text-xs text-slate-300">
                {(content.non_goals ?? []).map((ng, i) => (
                  <li key={i} className="flex items-start space-x-2">
                    <span className="text-rose-400 mt-0.5">•</span>
                    <span className="leading-relaxed">{ng}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Target Users */}
          <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Users className="w-4 h-4 text-brand-accent" />
              <span>Target Users</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(content.target_users ?? []).map((u, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg bg-canvas-surface/80 border border-canvas-border text-xs text-slate-300"
                >
                  {u}
                </div>
              ))}
            </div>
          </div>

          {/* Feature List */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-brand-orange" />
              <span>Features & Scope</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(content.features ?? []).map((feat) => {
                const priorityColor =
                  feat.priority === 'must'
                    ? 'bg-red-500/10 text-red-400 border-red-500/30'
                    : feat.priority === 'should'
                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700';

                return (
                  <div
                    key={feat.key}
                    className="p-4 rounded-xl bg-canvas-card border border-canvas-border space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-white">{feat.title}</h4>
                      <span
                        className={`text-[9px] uppercase font-mono px-2 py-0.5 rounded border ${priorityColor}`}
                      >
                        {feat.priority}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Phases and Tasks */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Layers className="w-4 h-4 text-brand-accent" />
              <span>Phases & Milestones</span>
            </h3>
            <div className="space-y-3">
              {(content.phases ?? []).map((ph) => (
                <div
                  key={ph.key}
                  className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-white">{ph.name}</h4>
                      <p className="text-xs text-slate-400">{ph.description}</p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-brand-orange border border-slate-700">
                      {ph.key}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {(ph.tasks ?? []).map((task) => (
                      <div
                        key={task.key}
                        className="p-3 rounded-lg bg-canvas-surface/80 border border-canvas-border space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-200">
                            {task.title}
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                            {task.type}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {task.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Assumptions & Open Questions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Assumptions */}
            <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span>Assumptions</span>
              </h3>
              <ul className="space-y-2 text-xs text-slate-300">
                {(currentPlan.assumptions ?? []).map((a, i) => (
                  <li key={i} className="flex items-start space-x-2">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span className="leading-relaxed">{a}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Open Questions */}
            <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <HelpCircle className="w-4 h-4 text-brand-accent" />
                <span>Open Questions</span>
              </h3>
              <ul className="space-y-2 text-xs text-slate-300">
                {(content.open_questions ?? []).map((q, i) => (
                  <li key={i} className="flex items-start space-x-2">
                    <span className="text-brand-accent mt-0.5">•</span>
                    <span className="leading-relaxed">{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
