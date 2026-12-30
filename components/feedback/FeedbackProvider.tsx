"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { CircleCheck, CircleX, LoaderCircle, TriangleAlert, X } from "lucide-react";

type ToastKind = "success" | "warning" | "error";
type ToastInput = { kind: ToastKind; title: string; message: string };
type ConfirmInput = {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  errorTitle?: string;
  onConfirm: () => Promise<void>;
};
type FeedbackContextValue = {
  toast: (input: ToastInput) => void;
  confirm: (input: ConfirmInput) => Promise<void>;
};
type ToastRecord = ToastInput & { id: number };
type ConfirmRecord = ConfirmInput;

const FeedbackContext = createContext<FeedbackContextValue | null>(null);
let toastSequence = 0;

export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error("useFeedback must be used inside FeedbackProvider.");
  return context;
}

export default function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const [dialog, setDialog] = useState<ConfirmRecord | null>(null);
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const resolverRef = useRef<(() => void) | null>(null);

  const toast = useCallback((input: ToastInput) => {
    const id = ++toastSequence;
    setToasts((current) => [...current, { ...input, id }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const finishDialog = useCallback(() => {
    setDialog(null);
    setConfirming(false);
    resolverRef.current?.();
    resolverRef.current = null;
    window.setTimeout(() => openerRef.current?.focus(), 0);
  }, []);

  const confirm = useCallback((input: ConfirmInput) => new Promise<void>((resolve) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    resolverRef.current = resolve;
    setDialog(input);
    setConfirming(false);
  }), []);

  useEffect(() => {
    if (!dialog) return;
    cancelRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !confirming) {
        event.preventDefault();
        finishDialog();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = [cancelRef.current, confirmRef.current].filter((item): item is HTMLButtonElement => Boolean(item && !item.disabled));
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      const activeIsInside = controls.includes(document.activeElement as HTMLButtonElement);
      if (!activeIsInside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [dialog, confirming, finishDialog]);

  async function runConfirm() {
    if (!dialog || confirming) return;
    setConfirming(true);
    try {
      await dialog.onConfirm();
      finishDialog();
    } catch (cause) {
      toast({ kind: "error", title: dialog.errorTitle ?? "Action couldn't be completed", message: cause instanceof Error ? cause.message : "Please try again." });
      setConfirming(false);
      window.setTimeout(() => cancelRef.current?.focus(), 0);
    }
  }

  return <FeedbackContext.Provider value={{ toast, confirm }}>
    {children}
    <div className="feedback-toast-stack" aria-label="Notifications">
      {toasts.map((item) => <Toast key={item.id} item={item} onClose={removeToast} />) }
    </div>
    {dialog && <div className="confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !confirming) finishDialog(); }}>
      <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-message">
        <header className="confirm-brand">
          <span className="confirm-brand-logo"><Image src="/images/logo.png" alt="" width={56} height={56} priority /></span>
          <strong>Victoria Apparel</strong><span className="confirm-brand-erp">ERP</span>
        </header>
        <div className="confirm-content">
          <div className={`confirm-icon ${dialog.destructive ? "confirm-icon-danger" : "confirm-icon-action"}`} aria-hidden="true">{dialog.destructive ? <TriangleAlert size={26}/> : <CircleCheck size={26}/>}</div>
          <h2 id="confirm-dialog-title">{dialog.title}</h2>
          <p id="confirm-dialog-message">{dialog.message}</p>
          <div className="confirm-actions">
            <button ref={cancelRef} className="confirm-cancel" type="button" disabled={confirming} onClick={finishDialog}>Cancel</button>
            <button ref={confirmRef} className={`confirm-submit ${dialog.destructive ? "confirm-submit-danger" : ""}`} type="button" disabled={confirming} onClick={() => void runConfirm()}>
            {confirming && <LoaderCircle className="confirm-spinner" size={17} aria-hidden="true"/>}{confirming ? "Working…" : dialog.confirmLabel ?? "Confirm"}
          </button>
          </div>
        </div>
      </section>
    </div>}
  </FeedbackContext.Provider>;
}

function Toast({ item, onClose }: { item: ToastRecord; onClose: (id: number) => void }) {
  useEffect(() => {
    if (item.kind !== "success") return;
    const timer = window.setTimeout(() => onClose(item.id), 4000);
    return () => window.clearTimeout(timer);
  }, [item.id, item.kind, onClose]);
  const Icon = item.kind === "success" ? CircleCheck : item.kind === "warning" ? TriangleAlert : CircleX;
  return <section className={`feedback-toast toast-${item.kind}`} role={item.kind === "error" ? "alert" : "status"} aria-live={item.kind === "error" ? "assertive" : "polite"}>
    <span className="feedback-toast-brand" aria-hidden="true">
      <Image src="/images/logo.png" alt="" width={42} height={42} />
      <span className="feedback-toast-status"><Icon size={19} strokeWidth={2.3}/></span>
    </span>
    <div className="feedback-toast-copy"><strong>{item.title}</strong><p>{item.message}</p></div>
    <button type="button" className="feedback-toast-close" onClick={() => onClose(item.id)} aria-label={`Close ${item.title} notification`}><X size={20}/></button>
  </section>;
}
