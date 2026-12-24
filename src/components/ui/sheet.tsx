"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { project, rubberband, spring } from "@/lib/spring";
import { cn } from "@/lib/utils";
import { IconButton } from "./button";

interface Drag {
  startY: number;
  base: number;
  samples: Array<{ y: number; t: number }>;
}

/**
 * Telefonda alttan gelen ve aşağı fırlatılarak kapanan, geniş ekranda ortada
 * açılan panel. Odak yönetimi ve Escape tuşu Dialog bileşenindendir.
 */
export function Sheet({
  open, onClose, title, description, children, footer, wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const offset = useRef(0);
  const stop = useRef<(() => void) | undefined>(undefined);

  const place = (value: number) => {
    offset.current = value;
    if (popup.current) popup.current.style.translate = `0 ${value}px`;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 640 || (event.target as HTMLElement).closest("button")) return;
    stop.current?.();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      startY: event.clientY, base: offset.current, samples: [{ y: event.clientY, t: event.timeStamp }],
    };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const { startY, base, samples } = drag.current;
    samples.push({ y: event.clientY, t: event.timeStamp });
    if (samples.length > 6) samples.shift();
    const next = base + event.clientY - startY;
    place(next >= 0 ? next : -rubberband(-next, 200));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const { samples } = drag.current;
    drag.current = null;
    const [first, last] = [samples[0], samples.at(-1)!];
    const velocity = last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0;
    const height = popup.current?.offsetHeight ?? 600;
    const dismiss = offset.current + project(velocity, 0.99) > height * 0.4;
    stop.current = spring({
      from: offset.current, to: dismiss ? height : 0, velocity,
      onFrame: place, onDone: dismiss ? onClose : undefined,
    });
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={(next) => {
        if (next) return;
        stop.current?.();
        offset.current = 0;
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="scrim fixed inset-0 z-50" />
        <Dialog.Viewport className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <Dialog.Popup
            ref={popup} initialFocus={popup}
            className={cn(
              "sheet pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-t-[1.75rem] bg-canvas shadow-(--shadow-float) outline-none",
              "sm:max-h-[86dvh] sm:rounded-[1.75rem] dark:bg-[#161618]",
              wide ? "sm:max-w-3xl" : "sm:max-w-lg",
            )}
          >
            <div
              className="shrink-0 touch-none px-5 pb-3 pt-2 sm:touch-auto sm:pt-5"
              onPointerDown={onPointerDown} onPointerMove={onPointerMove}
              onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
            >
              <div className="mx-auto mb-2.5 h-1.25 w-9 rounded-full bg-fill-strong sm:hidden" aria-hidden />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 pt-1">
                  <Dialog.Title className="t-title">{title}</Dialog.Title>
                  {description && (
                    <Dialog.Description className="t-sub mt-0.5 text-ink-2">{description}</Dialog.Description>
                  )}
                </div>
                <IconButton label="Kapat" onClick={onClose}><X /></IconButton>
              </div>
            </div>
            <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1", footer ? "pb-4" : "pb-[max(1.5rem,env(safe-area-inset-bottom))]")}>
              {children}
            </div>
            {footer && (
              <div className="flex shrink-0 items-center gap-2.5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-0.5px_0_var(--line)]">
                {footer}
              </div>
            )}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
