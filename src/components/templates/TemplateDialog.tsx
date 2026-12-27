'use client';

import React, { useEffect, useRef } from 'react';
import { Download, X } from 'lucide-react';
import { templateFile, type Template } from '@/lib/templates';

interface TemplateDialogProps {
  template: Template;
  onUse: (template: Template) => void;
  onClose: () => void;
}

export function TemplateDialog({ template, onUse, onClose }: TemplateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const design = template.kind === 'design';

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="template-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={`m-auto w-[calc(100%-2rem)] overflow-hidden rounded-3xl border border-canvas-border bg-canvas-surface p-0 text-neutral-200 backdrop:bg-black/70 ${
        design && !template.phone ? 'max-w-5xl' : 'max-w-md'
      }`}
    >
      <div className={`flex max-h-[calc(100dvh-2rem)] flex-col ${design ? 'h-[calc(100dvh-2rem)]' : ''}`}>
        <div className="flex shrink-0 items-center justify-between gap-4 py-2 pl-5 pr-2">
          <h2 id="template-dialog-title" className="truncate text-base font-semibold text-white">
            {template.name}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {template.kind === 'design' ? (
          <iframe
            src={templateFile(template)}
            title={`Pratinjau ${template.name}`}
            sandbox=""
            className="min-h-0 w-full flex-1 border-y border-canvas-border bg-white"
          />
        ) : (
          <div className="space-y-4 overflow-y-auto px-5 pb-1 text-sm">
            <p>{template.summary}</p>
            <p className="text-neutral-400">
              Berisi login, contoh fitur Catatan, dan tes. Dibuat dengan {template.stack.join(', ')}.
            </p>
            <pre className="overflow-x-auto rounded-2xl border border-canvas-border bg-canvas-bg p-4 text-xs leading-relaxed text-neutral-300">
              {template.run.join('\n')}
            </pre>
            {template.note && <p className="text-neutral-400">{template.note}</p>}
          </div>
        )}

        <div className="flex shrink-0 gap-3 p-4">
          <a
            href={templateFile(template)}
            download={design ? `${template.id}.html` : `starter-${template.id}.zip`}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-canvas-border px-4 text-sm font-medium text-neutral-200 hover:border-neutral-600"
          >
            <Download aria-hidden className="h-4 w-4" />
            {design ? 'Unduh HTML' : 'Unduh kode'}
          </a>
          <button
            type="button"
            onClick={() => onUse(template)}
            className="min-h-[44px] flex-1 rounded-full bg-accent px-4 text-sm font-semibold text-neutral-950 hover:bg-accent-hover"
          >
            Pakai
          </button>
        </div>
      </div>
    </dialog>
  );
}
