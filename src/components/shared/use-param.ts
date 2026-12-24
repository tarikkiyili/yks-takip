"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

/** ?yeni=1 gibi kısayol adresleriyle açılan formlar. */
export function useOpenParam(...names: string[]) {
  const params = useSearchParams();
  const [open, setOpen] = useState(() => names.some((name) => params.has(name)));
  return [
    open,
    (next: boolean) => {
      setOpen(next);
      if (!next && window.location.search) window.history.replaceState(null, "", window.location.pathname);
    },
  ] as const;
}
