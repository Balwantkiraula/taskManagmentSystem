import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastsContext = createContext(null);

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export function ToastsProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const remove = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (toast) => {
      const id = uid();
      const next = {
        id,
        type: toast?.type || 'success', // success | error | info
        message: toast?.message || '',
        durationMs: Number(toast?.durationMs) || 2500,
      };
      setToasts((t) => [...t, next]);
      const timer = window.setTimeout(() => remove(id), next.durationMs);
      timers.current.set(id, timer);
      return id;
    },
    [remove],
  );

  const value = useMemo(() => ({ push, remove }), [push, remove]);

  return (
    <ToastsContext.Provider value={value}>
      {children}
      <div className="fixed right-3 top-3 z-50 flex w-[min(420px,calc(100vw-24px))] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl border px-3 py-2 text-sm shadow-sm backdrop-blur bg-white/95 ${
              t.type === 'error'
                ? 'border-red-200 text-red-700'
                : t.type === 'info'
                  ? 'border-blue-200 text-blue-700'
                  : 'border-emerald-200 text-emerald-700'
            }`}
            role="status"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">{t.message}</div>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="shrink-0 rounded-md px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastsContext.Provider>
  );
}

export function useToasts() {
  const ctx = useContext(ToastsContext);
  if (!ctx) throw new Error('useToasts must be used within ToastsProvider');
  return ctx;
}

