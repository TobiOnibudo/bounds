"use client";

import { useId, useRef, type ReactNode } from "react";
import { ArrowUpRight, X } from "lucide-react";

export function DetailDialog({
  title,
  label,
  children,
  className = "",
}: {
  title: string;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  return (
    <>
      <button
        type="button"
        className={`detail-trigger ${className}`}
        onClick={() => dialog.current?.showModal()}
      >
        {label}
        <ArrowUpRight aria-hidden="true" size={16} />
      </button>
      <dialog
        onInvalidCapture={() => {
          if (!dialog.current?.open) dialog.current?.showModal();
        }}
        ref={dialog}
        aria-labelledby={headingId}
        className="detail-dialog"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            const bounds = event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < bounds.left ||
              event.clientX > bounds.right ||
              event.clientY < bounds.top ||
              event.clientY > bounds.bottom
            )
              dialog.current?.close();
          }
        }}
      >
        <div className="detail-dialog-header">
          <h2 id={headingId}>{title}</h2>
          <button
            type="button"
            aria-label="Close details"
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
