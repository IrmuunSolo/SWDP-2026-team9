import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { routes } from '@campusfind/contracts';
import { api, ApiError } from '../api/client';
import { postError } from './posts/shared/postUi';

export function problem(e: unknown) {
  if (e instanceof ApiError && e.status === 400)
    return 'Оруулсан утга эсвэл хуудасны зааг буруу байна. Мэдээллээ шалгана уу.';
  if (e instanceof ApiError && e.status === 404)
    return 'Мэдээлэл олдсонгүй эсвэл танд харагдах боломжгүй байна.';
  if (e instanceof ApiError && e.status === 409)
    return 'Төлөв өөрчлөгдсөн эсвэл хүлээлцэх ажиллагаа явагдаж байна. Одоогийн төлөвийг дахин шалгана уу.';
  if (e instanceof ApiError && e.status === 429)
    return 'Оролдлогын хязгаарт хүрлээ. Хэсэг хугацааны дараа дахин оролдоно уу.';
  return postError(e);
}
export function useResource<T>(id: string, params: Record<string, string> = {}) {
  const key = JSON.stringify(params);
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setData(undefined);
    void api<T>(id, { params: JSON.parse(key), signal: controller.signal })
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(problem(e));
      });
    return () => controller.abort();
  }, [id, key, version]);
  return { data, setData, error, reload: () => setVersion((n) => n + 1) };
}
export function Notice({ error, reload }: { error: string; reload: () => void }) {
  return error ? (
    <div role="alert">
      {error} <button onClick={reload}>Дахин шалгах</button>
    </div>
  ) : (
    <p role="status">Ачаалж байна…</p>
  );
}
export function useAction() {
  const active = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState('');
  useEffect(() => () => active.current?.abort(), []);
  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setMessage('');
    try {
      await work(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) setMessage(problem(e));
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return { pending, run, message, setMessage };
}
type FormProps<T> = {
  id: string;
  params?: Record<string, string>;
  children: React.ReactNode;
  label: React.ReactNode;
  onDone?: (data: T) => void;
  body?: (fields: FormData) => unknown;
  reset?: boolean;
  success?: string;
};
export function ActionForm<T>({
  id,
  params,
  children,
  label,
  onDone,
  body,
  reset,
  success = 'Хадгаллаа.',
}: FormProps<T>) {
  const action = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void action.run(async (signal) => {
      const fields = new FormData(form);
      const raw = body ? body(fields) : Object.fromEntries(fields);
      const schema = routes.find((route) => route.id === id)?.input;
      const result = schema?.safeParse(raw);
      if (result && !result.success) throw new Error('Талбаруудын утга болон уртыг шалгана уу.');
      const value = await api<T>(id, { params, body: result?.data, signal });
      if (signal.aborted) return;
      if (reset) form.reset();
      action.setMessage(success);
      onDone?.(value);
    });
  }
  return (
    <form method="post" onSubmit={submit}>
      <fieldset disabled={action.pending}>
        {children}
        <button>{action.pending ? 'Илгээж байна…' : label}</button>
      </fieldset>
      <span role="status">{action.message}</span>
    </form>
  );
}
export function useFeed<T extends { id: string }>(
  id: string,
  params: Record<string, string>,
  poll = false,
) {
  const key = JSON.stringify(params);
  const [items, setItems] = useState<T[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(true),
    [more, setMore] = useState(false);
  const request = useRef<(() => void) | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let cursor = '',
      running = false,
      timer: ReturnType<typeof setTimeout>;
    setItems([]);
    setError('');
    setBusy(true);
    setMore(false);
    async function load() {
      if (running || controller.signal.aborted) return;
      running = true;
      clearTimeout(timer);
      setBusy(true);
      try {
        const rows = await api<T[]>(id, {
          params: JSON.parse(key),
          query: { limit: 20, ...(cursor ? { after: cursor } : {}) },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (rows.length && rows.at(-1)?.id === cursor)
          throw new Error('Дараагийн хуудасны зааг буруу байна.');
        cursor = rows.at(-1)?.id ?? cursor;
        setItems((old) =>
          Array.from(new Map([...old, ...rows].map((row) => [row.id, row])).values()),
        );
        setMore(rows.length === 20);
        setError('');
        if (poll) timer = setTimeout(() => void load(), 5000);
      } catch (e) {
        if (!controller.signal.aborted) setError(problem(e));
      } finally {
        running = false;
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    request.current = () => void load();
    // Let an immediately disposed effect cancel before opening the first request.
    queueMicrotask(() => void load());
    return () => {
      controller.abort();
      clearTimeout(timer);
      request.current = null;
    };
  }, [id, key, poll]);
  const load = useCallback(() => request.current?.(), []);
  return { items, setItems, error, busy, more, load };
}
export function FeedFooter({
  error,
  busy,
  more,
  load,
}: {
  error: string;
  busy: boolean;
  more: boolean;
  load: () => void;
}) {
  return (
    <>
      {error && <Notice error={error} reload={load} />} {busy && <p role="status">Уншиж байна…</p>}
      {more && !error && (
        <button disabled={busy} onClick={load}>
          Цааш унших
        </button>
      )}
    </>
  );
}
