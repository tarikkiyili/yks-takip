"use client";

import { SignIn, SignUp } from "@clerk/nextjs";
import { CloudOff } from "lucide-react";
import Link from "next/link";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, Empty } from "@/components/ui/surface";
import { useAccount } from "./context";

/** Giriş ve kayıt formu; giriş hizmeti açılmazsa çıkış yolu gösterir. */
export function SignForm({ mode }: { mode: "in" | "up" }) {
  const { failed, loaded } = useAccount();
  return (
    <div className="mx-auto w-full max-w-md">
      {failed ? (
        <Card>
          <Empty
            icon={CloudOff} title="Giriş şu an açılamıyor" detail="İnternetini denetleyip yeniden dene. Bu arada uygulamayı hesapsız kullanabilirsin; kayıtların giriş yapınca hesabına eklenir."
            action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => location.reload()}>Yeniden dene</Button><LinkButton href="/" variant="tinted">Hesapsız devam et</LinkButton></div>}
          />
        </Card>
      ) : (
        <>
          {!loaded && <div className="h-80 rounded-card bg-card" role="status" aria-label="Giriş formu yükleniyor" />}
          {mode === "in" ? <SignIn /> : <SignUp />}
        </>
      )}
      <p className="t-foot mt-4 text-center text-ink-2">
        Hangi bilginin nerede durduğunu <Link className="font-medium text-accent-ink underline underline-offset-2" href="/gizlilik">gizlilik sayfasında</Link> oku.
      </p>
    </div>
  );
}
