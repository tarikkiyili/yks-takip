"use client";

import { trTR } from "@clerk/localizations/tr-TR";
import { ClerkProvider, useAuth, useClerk, useUser } from "@clerk/nextjs";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { eraseCloud, leave, startSync } from "@/lib/sync/engine";
import { AccountContext, type AccountInfo } from "./context";

const wording = {
  ...trTR,
  signIn: { ...trTR.signIn, start: { ...trTR.signIn?.start, title: "Hesabını aç", subtitle: "Google hesabınla veya e-postanla" } },
  signUp: { ...trTR.signUp, start: { ...trTR.signUp?.start, title: "Yeni hesap", subtitle: "Google hesabınla veya e-postanla" } },
};

/** Clerk'in formları uygulamanın renklerini ve köşelerini kullanır. */
const appearance = {
  variables: {
    colorPrimary: "var(--accent)", colorPrimaryForeground: "var(--on-accent)", colorBackground: "var(--card)", colorForeground: "var(--ink)",
    colorMutedForeground: "var(--ink-2)", colorInput: "var(--fill)", colorInputForeground: "var(--ink)", colorNeutral: "var(--ink)",
    borderRadius: "0.75rem", fontFamily: "inherit",
  },
  elements: { cardBox: { boxShadow: "none", width: "100%" }, rootBox: { width: "100%" },
    formButtonPrimary: { minHeight: "2.75rem", background: "var(--accent)", color: "var(--on-accent)", boxShadow: "none", "&:hover, &:focus, &:active": { background: "var(--accent)" }, "&::after": { display: "none" } },
    // Hesap silme Ayarlar'dan yapılır; oradan silinen hesap sunucudaki kayıtları bırakmaz.
    profileSection__danger: { display: "none" },
    socialButtonsBlockButton: { minHeight: "2.75rem" }, formFieldInput: { minHeight: "2.75rem" },
  },
};

function Bridge({ children }: { children: ReactNode }) {
  const { isLoaded, userId, getToken } = useAuth();
  const { user } = useUser();
  const clerk = useClerk();
  // Çıkış yarıda kalırsa eşitleme bununla yeniden başlar.
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!userId) return;
    return startSync({ userId, getToken }, {
      imported: () => toast("Eski kayıtların hesabından getirildi"),
      erased: () => void clerk.signOut({ redirectUrl: "/ayarlar/" })
        .then(() => toast("Hesabındaki veriler silinmiş. Bu cihazdaki kayıtların duruyor."), () => {}),
    });
    // getToken her oturumda aynı işi görür; eşitleme yalnızca hesap değişince yeniden başlar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, round]);

  const failed = !isLoaded && clerk.status === "error";
  const value = useMemo<AccountInfo>(() => ({
    enabled: true, loaded: isLoaded, failed, signedIn: !!userId,
    name: user?.firstName ?? user?.primaryEmailAddress?.emailAddress.split("@")[0] ?? "",
    email: user?.primaryEmailAddress?.emailAddress ?? "", image: user?.hasImage ? user.imageUrl : null,
    manage: () => clerk.openUserProfile(),
    signOut: async () => {
      try {
        const sent = await leave();
        await clerk.signOut({ redirectUrl: "/" });
        if (!sent) toast("Gönderilemeyen kayıtların saklandı. Bu cihazda yeniden giriş yapınca geri gelir.");
      } catch (error) {
        setRound((value) => value + 1);
        throw error;
      }
    },
    erase: async () => {
      await eraseCloud();
      // Silinen hesabın oturumu sunucuda da kapanmıştır; çıkış hata verirse sayfa yenilenince oturum düşer.
      await clerk.signOut({ redirectUrl: "/ayarlar/" }).catch(() => location.reload());
      toast("Hesabın silindi. Kayıtların bu cihazda duruyor.");
    },
  }), [isLoaded, userId, failed, user, clerk]);
  return <AccountContext value={value}>{children}</AccountContext>;
}

export function ClerkRoot({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      localization={wording} appearance={appearance} signInUrl="/sign-in/" signUpUrl="/sign-up/"
      signInFallbackRedirectUrl="/" signUpFallbackRedirectUrl="/" afterSignOutUrl="/"
    >
      <Bridge>{children}</Bridge>
    </ClerkProvider>
  );
}
