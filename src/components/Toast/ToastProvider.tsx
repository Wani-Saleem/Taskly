import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import "./Toast.css";

export type ToastVariant = "success" | "error" | "info" | "warning";

export type ToastOptions = {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
};

type ToastEntry = ToastOptions & {
  id: string;
  variant: ToastVariant;
  durationMs: number;
  leaving?: boolean;
};

type ToastContextValue = {
  showToast: (options: ToastOptions) => string;
  dismissToast: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastVariant, string> = {
  success: "✓",
  error: "!",
  info: "i",
  warning: "▲",
};

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const pausedRef = useRef<Set<string>>(new Set());

  const clearTimer = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((current) =>
        current.map((toast) =>
          toast.id === id ? { ...toast, leaving: true } : toast,
        ),
      );
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 180);
    },
    [clearTimer],
  );

  const scheduleDismiss = useCallback(
    (id: string, durationMs: number) => {
      clearTimer(id);
      if (durationMs <= 0) {
        return;
      }
      const timer = window.setTimeout(() => {
        if (!pausedRef.current.has(id)) {
          dismissToast(id);
        }
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [clearTimer, dismissToast],
  );

  const showToast = useCallback(
    (options: ToastOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const variant = options.variant ?? "info";
      const durationMs =
        options.durationMs ?? (variant === "error" ? 6000 : 4200);

      setToasts((current) => [
        ...current.slice(-4),
        { ...options, id, variant, durationMs },
      ]);
      scheduleDismiss(id, durationMs);
      return id;
    },
    [scheduleDismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="toast-viewport"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.variant === "error" ? "alert" : "status"}
            className={`toast-item toast-${toast.variant}${
              toast.leaving ? " is-leaving" : ""
            }`}
            onMouseEnter={() => {
              pausedRef.current.add(toast.id);
              clearTimer(toast.id);
            }}
            onMouseLeave={() => {
              pausedRef.current.delete(toast.id);
              scheduleDismiss(toast.id, 1800);
            }}
          >
            <span className="toast-icon" aria-hidden="true">
              {ICONS[toast.variant]}
            </span>
            <div className="toast-content">
              <p className="toast-title">{toast.title}</p>
              {toast.description && (
                <p className="toast-description">{toast.description}</p>
              )}
              {toast.actionLabel && toast.onAction && (
                <div className="toast-actions">
                  <button
                    type="button"
                    className="toast-action-button"
                    onClick={() => {
                      void toast.onAction?.();
                      dismissToast(toast.id);
                    }}
                  >
                    {toast.actionLabel}
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              className="toast-dismiss"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              ×
            </button>
            {toast.durationMs > 0 && (
              <div className="toast-progress" aria-hidden="true">
                <span
                  className="toast-progress-bar"
                  style={{ animationDuration: `${toast.durationMs}ms` }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return context;
};
