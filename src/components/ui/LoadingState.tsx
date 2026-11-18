'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = 'Loading…' }: LoadingStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4" role="status">
      <Loader2 className="w-8 h-8 text-brand-orange animate-spin" />
      <p className="mt-4 text-sm text-slate-400">{message}</p>
    </div>
  );
}
