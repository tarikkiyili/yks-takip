import { SignUp } from "@clerk/nextjs";
import { AuthShell } from "@/components/auth-shell";
import { clerkAuthAppearance } from "@/lib/clerk-appearance";

export default function SignUpPage() {
  return (
    <AuthShell
      title="Yeni çalışma alanını oluştur"
      description="Bölümünü seçip konularını, programlarını ve deneme sonuçlarını düzenli takip etmeye başla."
    >
      <SignUp
        appearance={clerkAuthAppearance}
        signInUrl="/sign-in"
        fallbackRedirectUrl="/"
      />
    </AuthShell>
  );
}
