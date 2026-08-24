export const clerkAuthAppearance = {
  elements: {
    rootBox: "w-full",
    cardBox: "w-full shadow-none",
    card: "w-full border border-slate-200 bg-white shadow-sm rounded-xl",
    headerTitle: "hidden",
    headerSubtitle: "hidden",
    socialButtonsBlockButton:
      "h-11 rounded-lg border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50",
    formButtonPrimary:
      "h-11 rounded-lg bg-[#172033] text-sm font-semibold text-white shadow-sm hover:bg-[#243047]",
    formFieldInput:
      "h-11 rounded-lg border-slate-200 text-sm text-slate-950 focus:border-[#4f8cff] focus:ring-[#dbeafe]",
    formFieldLabel: "text-sm font-medium text-slate-700",
    footerActionLink: "font-semibold text-[#315fdc] hover:text-[#172033]",
    identityPreviewEditButton: "text-[#315fdc]",
    formResendCodeLink: "text-[#315fdc]",
    otpCodeFieldInput:
      "rounded-lg border-slate-200 text-slate-950 focus:border-[#4f8cff]",
  },
} as const;
