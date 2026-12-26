'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';

interface MarkdownPreviewProps {
  content: string;
}

/**
 * Sanitized Markdown preview.
 * Strictly uses rehype-sanitize to prevent XSS and never trust
 * model output as raw HTML.
 */
export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  return (
    <div className="prose prose-invert max-w-none text-neutral-200 text-sm leading-relaxed space-y-4">
      <ReactMarkdown
        rehypePlugins={[rehypeSanitize]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-xl sm:text-2xl font-semibold text-white pb-2 border-b border-canvas-border mt-6 mb-3">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-lg sm:text-xl font-bold text-white pb-1.5 border-b border-canvas-border/60 mt-5 mb-2.5">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base font-semibold text-neutral-100 mt-4 mb-2">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-sm font-semibold text-neutral-200 mt-3 mb-1.5">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="text-neutral-300 leading-relaxed mb-3">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc list-inside space-y-1 my-2 pl-2 text-neutral-300">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside space-y-1 my-2 pl-2 text-neutral-300">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="text-neutral-300 text-sm">{children}</li>
          ),
          code: ({ className, children, ...props }) => {
            const isInline = !className;
            return isInline ? (
              <code
                className="px-1.5 py-0.5 rounded bg-neutral-800 text-accent font-mono text-xs border border-neutral-700"
                {...props}
              >
                {children}
              </code>
            ) : (
              <code className="text-xs font-mono text-neutral-200" {...props}>
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="p-4 rounded-lg bg-canvas-card border border-canvas-border overflow-x-auto my-3 text-xs font-mono text-neutral-200 leading-normal">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-accent pl-4 italic text-neutral-400 my-3">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-canvas-border my-6" />,
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
