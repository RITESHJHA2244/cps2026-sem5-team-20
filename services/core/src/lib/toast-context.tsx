"use client";

import React, { createContext, useContext, useState, useCallback, type ReactNode } from "react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "success") => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, message, type }]);

      setTimeout(() => {
        removeToast(id);
      }, 4000);
    },
    [removeToast],
  );

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
      <div
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          zIndex: 9999,
          pointerEvents: "none",
        }}
        aria-live="polite"
      >
        {toasts.map((toast) => {
          // success = forest green, error = muted rust red, info = neutral charcoal
          const bgColor =
            toast.type === "success"
              ? "var(--color-primary, #0B4F43)"
              : toast.type === "error"
                ? "var(--stage-rejected, #B4473C)"
                : "var(--color-text-primary, #1C1C1C)";
          const icon = toast.type === "success" ? "✓" : toast.type === "error" ? "!" : "i";
          return (
            <div
              key={toast.id}
              onClick={() => removeToast(toast.id)}
              style={{
                pointerEvents: "auto",
                cursor: "pointer",
                backgroundColor: bgColor,
                color: "var(--color-text-inverse, #FEFDF0)",
                borderRadius: "var(--radius-pill, 9999px)",
                padding: "10px 20px",
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "0.875rem",
                fontWeight: 500,
                boxShadow: "0 8px 24px -4px rgba(11, 79, 67, 0.25)",
                animation: "fadeIn 0.2s ease",
              }}
            >
              <span aria-hidden="true" style={{ fontSize: "1rem", lineHeight: 1 }}>
                {icon}
              </span>
              <span>{toast.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
