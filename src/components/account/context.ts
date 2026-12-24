"use client";

import { createContext, use } from "react";

export interface AccountInfo {
  /** Bu yayında hesap özelliği var mı? GitHub Pages sürümünde yoktur. */
  enabled: boolean;
  loaded: boolean;
  /** Giriş hizmetine ulaşılamadı; uygulama hesapsız çalışmayı sürdürür. */
  failed?: boolean;
  signedIn: boolean;
  name: string;
  email: string;
  image: string | null;
  manage: () => void;
  signOut: () => Promise<void>;
  /** Hesabı, içindeki her şeyle siler; cihazdaki kopya kalır. */
  erase: () => Promise<void>;
}

const none = async () => {};
export const AccountContext = createContext<AccountInfo>({
  enabled: false, loaded: true, failed: false, signedIn: false, name: "", email: "", image: null, manage: () => {}, signOut: none, erase: none,
});
export const useAccount = () => use(AccountContext);
