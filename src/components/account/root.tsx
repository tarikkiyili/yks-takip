import { Fragment } from "react";

/** Hesap özelliği olmayan derlemeye Clerk kodu hiç girmez. */
export const AccountRoot = process.env.NEXT_PUBLIC_ACCOUNTS ? (await import("./clerk-root")).ClerkRoot : Fragment;
