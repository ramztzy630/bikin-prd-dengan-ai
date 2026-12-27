'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RefreshCw, AlertTriangle, ChevronDown } from 'lucide-react';
import type { Plan, PlanSummary } from '@/lib/types/api';
import { ApiClientError } from '@/lib/api/client';
import {
  listPlans,
  getPlanVersion,
  generatePlan,
  formatPlanDate,
  formatPlanErrorMessage,
} from '@/lib/api/plans';
import { LoadingState, ErrorState, NotFoundState } from '@/components/ui';

interface PlanViewProps {
  projectId?: string;
  projectName?: string;
  onNotFound?: () => void;
}

interface PlanFetchError {
  code?: string;
  message: string;
  requestId?: string;
}

export function PlanView({ projectId, projectName, onNotFound }: PlanViewProps) {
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
  const [elapsed, setElapsed] = useState(0);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const planRef = useRef<HTMLElement | null>(null);
  const shouldScrollRef = useRef(false);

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

  useEffect(() => {
    if (!generating) {
      setElapsed(0);
      return;
    }
    setElapsed(0);
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [generating]);

  useEffect(() => {
    if (shouldScrollRef.current && currentPlan) {
      planRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      shouldScrollRef.current = false;
    }
  }, [currentPlan]);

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
      setGeneratorOpen(false);
      shouldScrollRef.current = true;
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
          title="Proyek tidak ditemukan"
          message="Proyek ini tidak ada atau kamu tidak punya akses."
          backHref="/dashboard"
          backLabel="Kembali ke proyek"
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
            title="Gagal memuat plan"
            message={fetchError.message}
            onRetry={fetchPlans}
          />
          {fetchError.requestId && (
            <p className="text-center text-xs text-neutral-500">
              Request ID: {fetchError.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  const generatorFields = (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="plan-instructions-input"
          className="text-sm font-medium text-neutral-300"
        >
          Instruksi (opsional)
        </label>
        <textarea
          id="plan-instructions-input"
          value={instructions}
          onChange={(e) => {
            setInstructions(e.target.value);
            if (validationError) setValidationError(null);
          }}
          disabled={generating}
          placeholder="Misalnya: fokus ke alur checkout"
          rows={plans.length === 0 ? 5 : 3}
          maxLength={4000}
          className={`w-full rounded-lg bg-canvas-surface border px-4 py-3 text-base text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-1 transition-colors resize-y min-h-[120px] ${
            validationError
              ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
              : 'border-canvas-border focus:border-accent focus:ring-accent'
          }`}
        />
        {validationError && (
          <p className="text-sm text-red-400 mt-1" role="alert">
            {validationError}
          </p>
        )}
      </div>

      {generateError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-300 space-y-1.5"
        >
          <div className="flex items-start space-x-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{generateError}</span>
          </div>
          <p className="text-xs text-red-300/80 pl-6">
            Jika waktu habis, muat ulang daftar plan untuk memastikan plan sudah
            tersimpan sebelum membuat lagi.
          </p>
        </div>
      )}

      {generating && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-lg bg-canvas-muted border border-accent/30 text-sm text-accent flex items-center space-x-2.5"
        >
          <RefreshCw className="w-4 h-4 animate-spin text-accent shrink-0" />
          <span>Berjalan {elapsed} dtk</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGenerate}
        disabled={generating}
        className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-full text-sm font-semibold bg-accent hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed text-neutral-950 transition-colors min-h-[48px]"
      >
        <span>
          {generating
            ? 'Menyusun…'
            : plans.length === 0
            ? 'Buat Plan'
            : 'Buat Versi Baru'}
        </span>
      </button>
    </div>
  );

  if (plans.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto w-full">
        <div className="max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 space-y-6">
          <h1 className="text-2xl font-semibold text-white">Plan</h1>

          <div className="p-5 sm:p-6 rounded-lg bg-canvas-card border border-canvas-border">
            {generatorFields}
          </div>
        </div>
      </div>
    );
  }

  const content = currentPlan?.content;

  return (
    <div className="flex-1 overflow-y-auto w-full">
      <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {/* Version list — only when there are 2 or more versions */}
        {plans.length >= 2 && (
          <div className="space-y-2">
            <div
              className="flex flex-wrap items-center gap-2"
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
                    className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium transition-colors min-h-[36px] whitespace-nowrap ${
                      isSelected
                        ? 'bg-canvas-muted text-accent border border-accent/40 font-semibold'
                        : 'bg-transparent border border-canvas-border text-neutral-300 hover:text-white hover:border-neutral-500'
                    }`}
                    aria-pressed={isSelected}
                  >
                    Versi {p.version}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Version Loading State */}
        {loadingVersion && (
          <div className="py-12 flex justify-center">
            <LoadingState message="Memuat versi plan…" />
          </div>
        )}

        {/* Rendered Plan Content */}
        {!loadingVersion && currentPlan && content && (
          <section ref={planRef} className="space-y-6 scroll-mt-20">
            {/* Plan Header */}
            <div className="space-y-3 ">
              <div className="flex flex-col md:flex-row md:items-center gap-2">
                <h2 className="order-2 md:order-1 text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                  {content.title}
                </h2>
                <span className="order-1 md:order-2 self-start whitespace-nowrap text-sm text-neutral-500">
                  Versi {currentPlan.version}
                </span>
              </div>
              <p className="text-[15px] text-neutral-400 leading-relaxed">
                {content.summary}
              </p>
              <p className="text-xs text-neutral-500">
                {formatPlanDate(currentPlan.created_at)}
              </p>
            </div>

            {/* Goals & Non-goals */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Goals */}
              <div className="border-t border-canvas-border pt-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <span>Tujuan</span>
                </h3>
                <ul className="space-y-2 text-sm text-neutral-300">
                  {(content.goals ?? []).map((g, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <span className="text-neutral-500">•</span>
                      <span className="leading-relaxed">{g}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Non-goals */}
              <div className="border-t border-canvas-border pt-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <span>Bukan Tujuan</span>
                </h3>
                <ul className="space-y-2 text-sm text-neutral-300">
                  {(content.non_goals ?? []).map((ng, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <span className="text-neutral-500">•</span>
                      <span className="leading-relaxed">{ng}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Target Users */}
            <div className="border-t border-canvas-border pt-4 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <span>Pengguna Sasaran</span>
              </h3>
              <ul className="space-y-1 text-sm text-neutral-300">
                {(content.target_users ?? []).map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>

            {/* Feature List */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <span>Fitur</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {(content.features ?? []).map((feat) => {
                                    return (
                    <div
                      key={feat.key}
                      className="p-4 rounded-lg bg-canvas-card border border-canvas-border space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-white">{feat.title}</h4>
                        <span className="text-xs text-neutral-500">
                          {{ must: 'Wajib', should: 'Penting', could: 'Opsional' }[feat.priority] ?? feat.priority}
                        </span>
                      </div>
                      <p className="text-sm text-neutral-400 leading-relaxed">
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
                <span>Fase</span>
              </h3>
              <div className="space-y-3">
                {(content.phases ?? []).map((ph) => (
                  <div
                    key={ph.key}
                    className="border-t border-canvas-border pt-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white">{ph.name}</h4>
                        <p className="text-sm text-neutral-400">{ph.description}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {(ph.tasks ?? []).map((task) => (
                        <div
                          key={task.key}
                          className="p-3 rounded-lg bg-canvas-surface/80 border border-canvas-border space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-neutral-200">
                              {task.title}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-400">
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
              <div className="border-t border-canvas-border pt-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <span>Asumsi</span>
                </h3>
                <ul className="space-y-2 text-sm text-neutral-300">
                  {(currentPlan.assumptions ?? []).map((a, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <span className="text-neutral-500">•</span>
                      <span className="leading-relaxed">{a}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Open Questions */}
              <div className="border-t border-canvas-border pt-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <span>Pertanyaan Terbuka</span>
                </h3>
                <ul className="space-y-2 text-sm text-neutral-300">
                  {(content.open_questions ?? []).map((q, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <span className="text-neutral-500">•</span>
                      <span className="leading-relaxed">{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* Collapsible generator below the plan */}
        <section className="rounded-lg bg-canvas-card border border-canvas-border overflow-hidden">
          <button
            type="button"
            onClick={() => setGeneratorOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-canvas-surface/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            aria-expanded={generatorOpen}
            aria-controls="plan-generator-panel"
          >
            <span className="flex items-center space-x-2 text-sm font-semibold text-white">
              <span>Buat Versi Baru</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-neutral-400 transition-transform ${
                generatorOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {generatorOpen && (
            <div
              id="plan-generator-panel"
              className="px-5 pb-5 pt-1 border-t border-canvas-border"
            >
              {generatorFields}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
