import { SignIn } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth-shell";
import { clerkAuthAppearance } from "@/lib/clerk-appearance";

export default function SignInPage() {
  return (
    <AuthShell
      title="Hesabına giriş yap"
      description="Programını, deneme analizlerini ve çalışma günlüğünü kaldığın yerden aç."
    >
      <SignIn
        appearance={clerkAuthAppearance}
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/"
      />
    </AuthShell>
  );
}
