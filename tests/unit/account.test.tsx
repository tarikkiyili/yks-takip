import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClerkRoot } from "@/components/account/clerk-root";
import { AccountContext, useAccount, type AccountInfo } from "@/components/account/context";
import { GroupsPage } from "@/components/account/groups";
import { AccountPanel } from "@/components/account/panel";
import { SharedReport } from "@/components/account/report";
import { AccountButton } from "@/components/account/status";
import { Toaster } from "@/components/ui/toast";
import * as engine from "@/lib/sync/engine";

const clerk = vi.hoisted(() => ({ status: "ready", userId: null as string | null, isLoaded: true, signOut: vi.fn(async () => {}), openUserProfile: vi.fn() }));
vi.mock("@clerk/nextjs", () => ({
  ClerkProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({ isLoaded: clerk.isLoaded, userId: clerk.userId, getToken: async () => "x" }),
  useUser: () => ({ user: clerk.userId ? { firstName: "Ayşe", hasImage: false, primaryEmailAddress: { emailAddress: "a@x.com" } } : null }),
  useClerk: () => clerk,
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/ayarlar/", useRouter: () => ({}), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/lib/sync/engine", async (original) => ({
  ...(await original<typeof engine>()),
  startSync: vi.fn(() => () => {}), leave: vi.fn(async () => true), eraseCloud: vi.fn(async () => {}), syncNow: vi.fn(async () => true),
  api: vi.fn(), apiJson: vi.fn(),
}));

const info: AccountInfo = {
  enabled: true, loaded: true, signedIn: true, name: "Ayşe", email: "a@x.com", image: null,
  manage: () => {}, signOut: async () => {}, erase: async () => {},
};
const show = (ui: React.ReactNode, change: Partial<AccountInfo> = {}) => render(<AccountContext value={{ ...info, ...change }}>{ui}<Toaster /></AccountContext>);
const answer = (replies: Record<string, unknown>) => vi.mocked(engine.apiJson).mockImplementation(async (path) => {
  const reply = replies[path];
  if (reply instanceof Error) throw reply;
  return reply as never;
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  Object.assign(clerk, { status: "ready", userId: null, isLoaded: true });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  answer({ "paylas/": { token: null }, "grup/": { groups: [] }, "gecmis/": { days: [] } });
});

describe("Clerk bağlantısı", () => {
  function Probe() {
    const { signedIn, loaded, failed, signOut } = useAccount();
    return <><p>{JSON.stringify({ signedIn, loaded, failed })}</p><button onClick={() => void signOut().catch(() => {})}>çık</button></>;
  }
  const page = () => render(<ClerkRoot><Probe /><Toaster /></ClerkRoot>);

  it("giriş hizmeti yavaş, kapalı veya oturumsuzken uygulama çalışır ve eşitleme başlamaz", () => {
    Object.assign(clerk, { isLoaded: false, status: "loading" });
    const view = page();
    expect(screen.getByText('{"signedIn":false,"loaded":false,"failed":false}')).toBeInTheDocument();
    clerk.status = "error";
    view.rerender(<ClerkRoot><Probe /></ClerkRoot>);
    expect(screen.getByText('{"signedIn":false,"loaded":false,"failed":true}')).toBeInTheDocument();
    expect(engine.startSync).not.toHaveBeenCalled();
  });

  it("çıkışta önce cihaz boşaltılır, gönderilemeyen varsa söylenir", async () => {
    clerk.userId = "a";
    vi.mocked(engine.leave).mockResolvedValue(false);
    page();
    await userEvent.click(screen.getByText("çık"));
    expect(vi.mocked(engine.leave).mock.invocationCallOrder[0]).toBeLessThan(clerk.signOut.mock.invocationCallOrder[0]);
    expect(await screen.findByText(/yeniden giriş yapınca geri gelir/)).toBeInTheDocument();
  });

  it("çıkış yarıda kalırsa eşitleme yeniden başlar", async () => {
    clerk.userId = "a";
    clerk.signOut.mockRejectedValueOnce(new Error("ağ"));
    page();
    expect(engine.startSync).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByText("çık"));
    await waitFor(() => expect(engine.startSync).toHaveBeenCalledTimes(2));
  });

  it("hesap başka yerden silindiyse çıkılır ve bildirilir", async () => {
    clerk.userId = "a";
    page();
    await act(async () => vi.mocked(engine.startSync).mock.calls[0][1]?.erased?.());
    expect(clerk.signOut).toHaveBeenCalled();
    expect(await screen.findByText(/Bu cihazdaki kayıtların duruyor/)).toBeInTheDocument();
  });
});

describe("hesap düğmesi", () => {
  it("oturumsuz kullanıcıya giriş, hesabı açılmayan kullanıcıya durumu gösterir", () => {
    const { unmount } = show(<AccountButton />, { signedIn: false });
    expect(screen.getByRole("link", { name: "Giriş yap" })).toHaveAttribute("href", "/sign-in");
    unmount();
    localStorage.setItem("yks-takip:hesap", "a");
    show(<AccountButton />, { signedIn: false, loaded: false, failed: true });
    expect(screen.getByRole("link", { name: "Hesabına ulaşılamıyor" })).toBeInTheDocument();
    expect(screen.queryByText("Giriş yap")).toBeNull();
  });
});

describe("hesap bölümü", () => {
  it("hesapsız yayında görünmez", () => {
    show(<AccountPanel />, { enabled: false });
    expect(screen.queryByText("Hesabın")).toBeNull();
  });

  it("hesaba ulaşılamazken kayıtların durduğunu söyler", () => {
    localStorage.setItem("yks-takip:hesap", "a");
    show(<AccountPanel />, { signedIn: false, loaded: false, failed: true });
    expect(screen.getByText(/Kayıtların bu cihazda duruyor/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeInTheDocument();
  });

  it("paylaşım durumu öğrenilemezse kapalı göstermez", async () => {
    answer({ "paylas/": new engine.ApiError("Sunucuda bir sorun oldu.", 500) });
    show(<AccountPanel />);
    expect(await screen.findByText(/Durumu öğrenilemedi/)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).toBeNull();
    answer({ "paylas/": { token: "abc" } });
    await userEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
    expect(await screen.findByRole("switch")).toBeChecked();
  });

  it("hesap silme onay ister, yarıda kalırsa nedenini söyler", async () => {
    const erase = vi.fn().mockRejectedValue(new engine.ApiError("Yeniden dene.", 502));
    show(<AccountPanel />, { erase });
    await userEvent.click(await screen.findByRole("button", { name: "Sil" }));
    expect(erase).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole("button", { name: "Hesabımı kalıcı olarak sil" }));
    expect(await screen.findByText("Yeniden dene.")).toBeInTheDocument();
    expect(erase).toHaveBeenCalledOnce();
  });
});

describe("grup sayfası", () => {
  const group = { id: "g", name: "Sınıf", code: "ABCD2345", owner: true, members: [{ name: "Ayşe", me: true, minutes: 60, questions: 5, today: 10 }, { name: "Can", me: false, minutes: 90, questions: 1, today: 0 }] };

  it("ulaşılamayan, oturumsuz, boş ve hatalı durumları ayırır", async () => {
    const failed = show(<GroupsPage />, { signedIn: false, loaded: false, failed: true });
    expect(screen.getByText("Hesabına ulaşılamıyor")).toBeInTheDocument();
    failed.unmount();
    const guest = show(<GroupsPage />, { signedIn: false });
    expect(screen.getAllByRole("link", { name: "Giriş yap" }).length).toBeGreaterThan(0);
    expect(engine.apiJson).not.toHaveBeenCalled();
    guest.unmount();
    const empty = show(<GroupsPage />);
    expect(await screen.findByText("Henüz grubun yok")).toBeInTheDocument();
    empty.unmount();
    answer({ "grup/": new TypeError("ağ") });
    show(<GroupsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("İnternet bağlantını kontrol et.");
    answer({ "grup/": { groups: [group] } });
    await userEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));
    const names = await screen.findAllByRole("listitem");
    expect(names[0]).toHaveTextContent("Can");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

it("kapatılmış paylaşım bağlantısı nedenini söyler", async () => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "Bu bağlantı kapatılmış veya hiç olmamış." }), { status: 404 }));
  show(<SharedReport />);
  expect(await screen.findByText("Bu bağlantı kapatılmış veya hiç olmamış.")).toBeInTheDocument();
});
