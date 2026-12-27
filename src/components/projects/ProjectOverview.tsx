'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Download, FileText, SquareCheck, Workflow } from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';
import { listDocuments } from '@/lib/api/documents';
import { getPlanVersion, listPlans } from '@/lib/api/plans';
import { getWorkflow } from '@/lib/api/workflow';
import { TASK_STATUS_LABELS, TASK_STATUSES, taskNodes, taskStatus } from '@/lib/tasks';
import { selectionFrom, templateFile } from '@/lib/templates';
import { workflowWritesSettled } from '@/lib/workflowWrites';
import type { DocumentSummary, GetWorkflowResponse, Plan } from '@/lib/types/api';

type Section = 'plan' | 'workflow' | 'tasks' | 'documents';

interface ProjectOverviewProps {
  projectId: string;
  description: string | null;
  onOpen: (section: Section) => void;
  onNotFound: () => void;
}

interface OverviewData {
  plan: Plan | null;
  workflow: GetWorkflowResponse;
  documents: DocumentSummary[];
}

async function loadOverview(projectId: string): Promise<OverviewData> {
  await workflowWritesSettled(projectId);
  const [{ plans }, workflow, { documents }] = await Promise.all([
    listPlans(projectId),
    getWorkflow(projectId),
    listDocuments(projectId),
  ]);
  const newest = Math.max(0, ...plans.map((p) => p.version));
  const plan = newest > 0 ? (await getPlanVersion(projectId, newest)).plan : null;
  return { plan, workflow, documents };
}

function OverviewCard({
  title,
  detail,
  icon: Icon,
  wide = false,
  onClick,
  children,
}: {
  title: string;
  detail: string;
  icon: React.ElementType;
  wide?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-w-0 flex-col overflow-hidden rounded-3xl border border-canvas-border bg-canvas-card text-left transition-colors hover:border-neutral-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        wide ? 'col-span-2' : ''
      }`}
    >
      <span
        aria-hidden
        className={`block w-full overflow-hidden px-4 pt-4 [mask-image:linear-gradient(#000_60%,transparent)] ${
          wide ? 'h-52' : 'h-40'
        }`}
      >
        {children}
      </span>
      <span className="block p-4">
        <span className="flex items-center gap-2 text-base font-medium text-white">
          <Icon aria-hidden className="h-4 w-4 shrink-0 text-neutral-400" />
          {title}
        </span>
        <span className="mt-1 block text-sm text-neutral-400">{detail}</span>
      </span>
    </button>
  );
}

const SHEET =
  'block h-full overflow-hidden rounded-t-xl border border-b-0 border-canvas-border bg-canvas-bg p-3 text-xs leading-relaxed text-neutral-400';

export function ProjectOverview({
  projectId,
  description,
  onOpen,
  onNotFound,
}: ProjectOverviewProps) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    setData(null);
    try {
      setData(await loadOverview(projectId));
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'NOT_FOUND') {
        onNotFound();
        return;
      }
      setFailed(true);
    }
  }, [projectId, onNotFound]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) {
    return <ErrorState title="Gagal memuat ringkasan" onRetry={load} />;
  }
  if (!data) return <LoadingState message="Memuat ringkasan…" />;

  const { plan, workflow, documents } = data;
  const milestones = workflow.nodes.filter((n) => n.node_type === 'milestone');
  const steps = (milestones.length > 0 ? milestones : workflow.nodes).slice(0, 4);

  const tasks = taskNodes(workflow.nodes);
  const count = (status: string) => tasks.filter((n) => taskStatus(n.data) === status).length;
  const { starter, design } = selectionFrom(description);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl p-3 sm:p-8">
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <OverviewCard
            wide
            title="Alur Kerja"
            icon={Workflow}
            detail={
              workflow.nodes.length > 0
                ? `${workflow.nodes.length} node, ${milestones.length} fase`
                : 'Belum dibuat'
            }
            onClick={() => onOpen('workflow')}
          >
            <span className="grid grid-cols-2 gap-3">
              {steps.map((node, index) => (
                <span
                  key={node.node_key}
                  className="block h-24 min-w-0 overflow-hidden rounded-2xl border border-canvas-border bg-canvas-bg p-3"
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-neutral-100">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] text-neutral-950">
                      {index + 1}
                    </span>
                    <span className="truncate">{node.title}</span>
                  </span>
                  <span className="mt-2 line-clamp-2 text-xs text-neutral-500">
                    {node.description}
                  </span>
                </span>
              ))}
            </span>
          </OverviewCard>

          <OverviewCard
            title="Plan"
            icon={ClipboardList}
            detail={
              plan
                ? `Versi ${plan.version}, ${plan.content.features?.length ?? 0} fitur`
                : 'Belum dibuat'
            }
            onClick={() => onOpen('plan')}
          >
            <span className={SHEET}>
              {plan && (
                <>
                  <span className="block font-semibold text-neutral-100">
                    {plan.content.title}
                  </span>
                  <span className="mt-1 block">{plan.content.summary}</span>
                </>
              )}
            </span>
          </OverviewCard>

          <OverviewCard
            title="Task"
            icon={SquareCheck}
            detail={tasks.length > 0 ? `${count('done')} dari ${tasks.length} selesai` : 'Belum dibuat'}
            onClick={() => onOpen('tasks')}
          >
            <span className={SHEET}>
              {tasks.length > 0 &&
                TASK_STATUSES.map((status) => (
                  <span key={status} className="flex justify-between gap-2">
                    {TASK_STATUS_LABELS[status]}
                    <span className="text-neutral-100">{count(status)}</span>
                  </span>
                ))}
            </span>
          </OverviewCard>

          <OverviewCard
            wide
            title="Dokumen"
            icon={FileText}
            detail={documents.length > 0 ? `${documents.length} berkas` : 'Belum dibuat'}
            onClick={() => onOpen('documents')}
          >
            <span className={SHEET}>
              {documents.map((doc) => (
                <span key={doc.id} className="block truncate">
                  {doc.file_name}
                </span>
              ))}
            </span>
          </OverviewCard>
        </div>
        {(starter || design) && (
          <ul className="mt-3 divide-y divide-canvas-border rounded-3xl border border-canvas-border bg-canvas-card px-4 sm:mt-4">
            {[starter, design].map(
              (template) =>
                template && (
                  <li key={template.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                    <span className="min-w-0 truncate text-neutral-200">
                      {template.kind === 'starter' ? 'Template' : 'Desain'} {template.name}
                    </span>
                    <a
                      href={templateFile(template)}
                      download={
                        template.kind === 'starter' ? `starter-${template.id}.zip` : `${template.id}.html`
                      }
                      className="flex min-h-[44px] shrink-0 items-center gap-2 text-neutral-300 hover:text-white"
                    >
                      <Download aria-hidden className="h-4 w-4" />
                      Unduh
                    </a>
                  </li>
                )
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
