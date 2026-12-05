"use client";

import { useId, useRef, type ReactNode } from "react";
import { ArrowUpRight, X } from "lucide-react";

export function DetailDialog({
  title,
  label,
  children,
  className = "",
  dialogClassName = "",
  scrollable = false,
}: {
  title: string;
  label: string;
  children: ReactNode;
  className?: string;
  dialogClassName?: string;
  scrollable?: boolean;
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
        className={`detail-dialog ${dialogClassName} ${scrollable ? "detail-dialog--scrollable" : ""}`}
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
        {scrollable ? (
          <div
            className="detail-dialog-scroll"
            role="region"
            aria-label={`${title} content`}
            tabIndex={0}
          >
            {children}
          </div>
        ) : (
          children
        )}
      </dialog>
    </>
  );
}
