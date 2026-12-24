"use client";

import { useEffect, useSyncExternalStore } from "react";

interface Toast {
  id: number;
  text: string;
  undo?: () => void;
}

let current: Toast | null = null;
let counter = 0;
const listeners = new Set<() => void>();
const set = (next: Toast | null) => {
  current = next;
  listeners.forEach((listener) => listener());
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const read = () => current;
const nothing = () => null;

export const toast = (text: string, undo?: () => void) => set({ id: (counter += 1), text, undo });

export function Toaster() {
  const item = useSyncExternalStore(subscribe, read, nothing);
  useEffect(() => {
    if (!item) return;
    const timer = setTimeout(() => set(null), item.undo ? 7000 : 3500);
    return () => clearTimeout(timer);
  }, [item]);

  return (
    <div
      role="status" aria-live="polite"
      className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar)+1rem)] z-[60] flex justify-center px-4"
    >
      {item && (
        <div key={item.id} className="toast glass pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-full pl-5 pr-2 shadow-(--shadow-float)">
          <span className="t-sub py-2 pr-3 font-medium">{item.text}</span>
          {item.undo && (
            <button
              type="button"
              className="press t-sub min-h-10 shrink-0 touch:min-h-11 rounded-full bg-accent px-4 font-semibold text-on-accent"
              onClick={() => {
                item.undo?.();
                set(null);
              }}
            >
              Geri al
            </button>
          )}
        </div>
      )}
    </div>
  );
}
