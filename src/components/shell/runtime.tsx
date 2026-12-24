"use client";

import { useEffect } from "react";
import { toast } from "@/components/ui/toast";
import { playChime } from "@/lib/chime";
import { getData, onStorageError } from "@/lib/store";
import { getTimer, isPhaseOver, nextPhase, setTimer } from "@/lib/timer";
import { BASE_PATH } from "@/lib/base-path";

/** Sayfalardan bağımsız çalışan işler: sayaç bitişi, çevrimdışı destek, temizlik. */
export function Runtime() {
  useEffect(() => {
    const check = () => {
      const { settings } = getData();
      const timer = getTimer();
      if (!isPhaseOver(timer, settings, Date.now())) return;
      const wasFocus = timer.phase === "focus";
      setTimer((state) => nextPhase(state, settings, Date.now()));
      const text = wasFocus ? "Odak bitti. Mola zamanı." : "Mola bitti. Yeniden başlayabilirsin.";
      toast(text);
      if (settings.sound) playChime();
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        void navigator.serviceWorker?.ready.then((registration) =>
          registration.showNotification("YKS Takip", { body: text, tag: "sayac", icon: `${BASE_PATH}/icon-192.png` }),
        );
      }
    };
    const interval = setInterval(check, 500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => onStorageError(toast), []);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${BASE_PATH}/sw.js`).catch(() => {});
    }
    const idle = setTimeout(() => {
      void import("@/lib/store/backup").then(({ sweepImages }) => sweepImages(getData())).catch(() => {});
    }, 5000);
    return () => clearTimeout(idle);
  }, []);

  return null;
}
