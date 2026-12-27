import { useState, type FormEvent } from 'react';
import type { Result } from './server.functions';

/** Runs a server function from a form and tracks its error and progress. */
export function useSubmit(send: (form: FormData) => Promise<Result>, done: () => unknown) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(undefined);
    try {
      const result = await send(new FormData(form));
      if (result.error) return setError(result.error);
      form.reset();
      await done();
    } catch {
      setError('Tidak bisa terhubung. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return { error, pending, onSubmit };
}
