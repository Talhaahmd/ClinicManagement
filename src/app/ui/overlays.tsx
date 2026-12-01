import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Btn, Icon } from "./ui";

/* Native <dialog> gives focus trapping, Escape and correct stacking. */
function Dialog({ onClose, className, labelledBy, children }: { onClose: () => void; className: string; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={labelledBy}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onPointerDown={(e) => e.target === ref.current && (ref.current.dataset.backdrop = "1")}
      onClick={(e) => { if (e.target === ref.current && ref.current.dataset.backdrop) onClose(); delete ref.current?.dataset.backdrop; }}
      className={`bg-white p-0 text-ink backdrop:bg-ink/45 backdrop:backdrop-blur-[2px] ${className}`}
    >
      {children}
    </dialog>
  );
}

function Shell({ title, subtitle, onClose, footer, children }: { title: string; subtitle?: string; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex max-h-[inherit] flex-col">
      <header className="flex items-start justify-between gap-3 border-b border-ink/8 px-4 py-3.5 sm:px-6">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold tracking-[-0.025em]">{title}</h2>
          {subtitle && <p className="text-xs text-ink/50">{subtitle}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper hover:bg-mist">
          <Icon name="close" className="h-4 w-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
      {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-ink/8 px-4 py-3 sm:px-6">{footer}</footer>}
    </div>
  );
}

type OverlayProps = { title: string; subtitle?: string; onClose: () => void; footer?: ReactNode; children: ReactNode };

export const Modal = ({ wide, ...p }: OverlayProps & { wide?: boolean }) => (
  <Dialog onClose={p.onClose} labelledBy={p.title} className={`m-auto max-h-[92dvh] w-[calc(100%-16px)] rounded-3xl open:flex open:flex-col ${wide ? "max-w-3xl" : "max-w-xl"}`}>
    <Shell {...p} />
  </Dialog>
);

export const Drawer = (p: OverlayProps) => (
  <Dialog onClose={p.onClose} labelledBy={p.title} className="my-0 ml-auto mr-0 h-dvh max-h-dvh w-full max-w-md sm:rounded-l-3xl open:flex open:flex-col">
    <Shell {...p} />
  </Dialog>
);

/* ── Toasts and confirmations ────────────────────────────────────────── */
type Toast = { id: number; text: string; error: boolean };
type ConfirmRequest = { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean };

const ToastContext = createContext<(text: string, error?: boolean) => void>(() => {});
const ConfirmContext = createContext<(req: ConfirmRequest) => Promise<boolean>>(async () => false);
export const useToast = () => useContext(ToastContext);
export const useConfirm = () => useContext(ConfirmContext);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<(ConfirmRequest & { resolve: (ok: boolean) => void }) | null>(null);
  const region = useRef<HTMLDivElement>(null);
  const counter = useRef(0);

  const toast = useCallback((text: string, error = false) => {
    const id = ++counter.current;
    setToasts((all) => [...all.slice(-2), { id, text, error }]);
    window.setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), error ? 7000 : 4000);
  }, []);

  // A popover sits in the top layer, so toasts stay visible above open dialogs.
  useEffect(() => {
    const el = region.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (toasts.length) el.showPopover();
  }, [toasts]);

  const confirm = useCallback((req: ConfirmRequest) => new Promise<boolean>((resolve) => setPending({ ...req, resolve })), []);
  const answer = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        {pending && <ConfirmationDialog {...pending} onAnswer={answer} />}
        <div ref={region} popover="manual" aria-live="polite" className="fixed inset-auto bottom-3 right-3 m-0 w-[min(360px,calc(100vw-24px))] space-y-2 border-0 bg-transparent p-0">
          {toasts.map((t) => (
            <div key={t.id} role={t.error ? "alert" : "status"} className={`rise rounded-2xl px-4 py-3 text-[13px] font-medium shadow-xl shadow-ink/20 ${t.error ? "bg-[#8f1c13] text-white" : "bg-ink text-white"}`}>
              <span className={`mr-2 inline-block h-2 w-2 rounded-full ${t.error ? "bg-[#ffb4a8]" : "bg-lime"}`} />
              {t.text}
            </div>
          ))}
        </div>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

function ConfirmationDialog({ title, message, confirmLabel = "Confirm", danger, onAnswer }: ConfirmRequest & { onAnswer: (ok: boolean) => void }) {
  return (
    <Modal
      title={title}
      onClose={() => onAnswer(false)}
      footer={
        <>
          <Btn onClick={() => onAnswer(false)}>Go back</Btn>
          <Btn variant={danger ? "danger" : "primary"} onClick={() => onAnswer(true)}>{confirmLabel}</Btn>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-ink/70">{message}</div>
    </Modal>
  );
}

/** Runs a service call with a busy flag and a success or error toast. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = useCallback(
    async <T,>(task: () => Promise<T>, success?: string): Promise<{ value: T } | null> => {
      if (running.current) return null; // guards against double submission
      running.current = true;
      setBusy(true);
      try {
        const value = await task();
        if (success) toast(success);
        return { value };
      } catch (error) {
        toast(error instanceof Error ? error.message : "Something went wrong.", true);
        return null;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [toast],
  );
  return { busy, run };
}
