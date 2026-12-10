import { useEffect, useRef, useState } from "react";

interface Props {
  label: string;
  question: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  className?: string;
}

/** A destructive action that asks inline before it runs, instead of a browser dialog. */
export function ConfirmButton({ label, question, confirmLabel, onConfirm, className = "" }: Props) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (asking) cancelRef.current?.focus();
  }, [asking]);

  if (!asking) {
    return (
      <button type="button" className={`btn btn-quiet ${className}`} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }

  return (
    <span className="confirm" role="group" aria-label={question}>
      <span className="confirm-question">{question}</span>
      <button
        type="button"
        className="btn btn-danger btn-small"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setAsking(false);
          }
        }}
      >
        {confirmLabel}
      </button>
      <button ref={cancelRef} type="button" className="btn btn-quiet btn-small" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
