'use client';

import { useActionState } from 'react';
import type { FormState } from './actions';

/** A form that shows the action's error and disables its fields while saving. */
export function ActionForm({
  action,
  className,
  children,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit}>
      <fieldset disabled={pending} className={className}>
        {children}
      </fieldset>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
