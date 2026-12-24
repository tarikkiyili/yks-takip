"use client";

import { CloudOff, Copy, LogOut, Plus, RefreshCw, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shell/page";
import { Button, IconButton, LinkButton } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/fields";
import { Sheet } from "@/components/ui/sheet";
import { Badge, Bar, Card, Empty, Section } from "@/components/ui/surface";
import { toast } from "@/components/ui/toast";
import { formatInt, formatMinutes, percent } from "@/lib/format";
import { useData } from "@/lib/store";
import { apiJson, syncNow } from "@/lib/sync/engine";
import { cn } from "@/lib/utils";
import { useAccount } from "./context";
import { copyText, errorText } from "./panel";

interface Member { name: string; me: boolean; minutes: number; questions: number; today: number }
interface Group { id: string; name: string; code: string; owner: boolean; members: Member[] }
type Measure = "minutes" | "questions";

export function GroupsPage() {
  const { signedIn, loaded, failed } = useAccount();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState("");
  const [measure, setMeasure] = useState<Measure>("minutes");
  const [adding, setAdding] = useState<"join" | "create" | null>(null);
  const [leaving, setLeaving] = useState<Group | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      // Kendi son kaydın da sıralamada görünsün.
      await syncNow();
      setGroups((await apiJson<{ groups: Group[] }>("grup/")).groups);
      setError("");
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    const first = setTimeout(() => void load());
    const timer = setInterval(() => document.visibilityState === "visible" && void load(), 5 * 60_000);
    const seen = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", seen);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [signedIn, load]);

  if (failed) {
    return (
      <Page title="Grup">
        <Card><Empty icon={CloudOff} title="Hesabına ulaşılamıyor" detail="Grupların için internet gerekir. Uygulamanın kalanını kullanmaya devam edebilirsin." action={<Button onClick={() => location.reload()}>Yeniden dene</Button>} /></Card>
      </Page>
    );
  }
  if (loaded && !signedIn) {
    return (
      <Page title="Grup">
        <Card><Empty icon={UsersRound} title="Arkadaşlarınla birlikte çalış" detail="Bir grup kur, kodunu paylaş. Bu hafta kimin ne kadar çalıştığını birlikte görün." action={<LinkButton href="/sign-in" prefetch={false}>Giriş yap</LinkButton>} /></Card>
      </Page>
    );
  }
  return (
    <Page
      title="Grup" subtitle="Bu hafta, pazartesiden beri"
      action={!!groups?.length && <><IconButton label="Yenile" disabled={refreshing} onClick={() => void load()}><RefreshCw className={cn("size-5", refreshing && "animate-spin motion-reduce:animate-none")} aria-hidden /></IconButton><Button variant="tinted" onClick={() => setAdding("join")}>Kodla katıl</Button><Button onClick={() => setAdding("create")}><Plus className="size-4.5" aria-hidden />Grup kur</Button></>}
    >
      {error && <div role="alert" className="t-sub mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card bg-warn-soft px-4 py-3"><p>{error}</p><Button size="sm" variant="tinted" onClick={() => void load()}>Yeniden dene</Button></div>}
      {!groups ? !error && <div className="h-64 rounded-card bg-card" role="status" aria-label="Yükleniyor" /> : !groups.length ? (
        <Card>
          <Empty
            icon={UsersRound} title="Henüz grubun yok" detail="Bir grup kur ve kodunu arkadaşlarına gönder, ya da sana gelen kodla katıl. Yalnızca adın, haftalık süren ve soru sayın görünür."
            action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => setAdding("create")}>Grup kur</Button><Button variant="tinted" onClick={() => setAdding("join")}>Kodla katıl</Button></div>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          <Segmented<Measure> label="Sıralama ölçüsü" className="w-full max-w-xs" value={measure} onChange={setMeasure} options={[{ value: "minutes", label: "Süre" }, { value: "questions", label: "Soru" }]} />
          {groups.map((group) => {
            const members = [...group.members].sort((a, b) => b[measure] - a[measure] || a.name.localeCompare(b.name, "tr"));
            const top = Math.max(1, members[0][measure]);
            return (
              <Section key={group.id} title={group.name}>
                <Card>
                  <ol className="rows">
                    {members.map((member, index) => (
                      <li key={index} className={cn("flex items-center gap-3 px-4 py-3", member.me && "bg-accent-soft/50")}>
                        <span className="t-headline num w-6 shrink-0 text-center text-ink-2">{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <p className="t-sub flex items-center gap-2 font-medium"><span className="truncate">{member.name}</span>{member.me && <Badge tone="accent">Sen</Badge>}</p>
                          <Bar className="mt-1.5 h-1.5" value={percent(member[measure], top)} label={`${member.name}, birinciye göre`} />
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="t-sub num font-semibold">{measure === "minutes" ? formatMinutes(member.minutes) : `${formatInt(member.questions)} soru`}</p>
                          <p className="t-foot num text-ink-2">Bugün {formatMinutes(member.today)}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="flex flex-wrap items-center gap-2 px-4 py-3 shadow-[0_-0.5px_0_var(--line)]">
                    <p className="t-foot mr-auto text-ink-2">Katılma kodu <span className="num t-sub select-all font-semibold tracking-wider text-ink">{group.code}</span></p>
                    <Button size="sm" variant="tinted" onClick={() => void copyText(group.code, "Kod kopyalandı")}><Copy className="size-4" aria-hidden />Kopyala</Button>
                    <Button size="sm" variant="gray" onClick={() => setLeaving(group)}><LogOut className="size-4" aria-hidden />{group.owner ? "Kapat" : "Ayrıl"}</Button>
                  </div>
                </Card>
              </Section>
            );
          })}
        </div>
      )}
      <Sheet open={!!adding} onClose={() => setAdding(null)} title={adding === "create" ? "Grup kur" : "Gruba katıl"}>
        {adding && <GroupForm mode={adding} onDone={() => { setAdding(null); void load(); }} />}
      </Sheet>
      <Sheet open={!!leaving} onClose={() => setLeaving(null)} title={leaving?.owner ? `${leaving.name} kapatılsın mı?` : `${leaving?.name ?? ""} grubundan ayrıl`} description={leaving?.owner ? "Grubu sen kurdun; kapatınca bütün üyeler için silinir." : "Kodla yeniden katılabilirsin."}>
        <Button
          variant="danger" className="w-full" disabled={busy}
          onClick={() => {
            setBusy(true);
            void apiJson(`grup/${leaving!.id}/`, { method: "DELETE" })
              .then(() => { setLeaving(null); return load(); }, (reason) => toast(errorText(reason)))
              .finally(() => setBusy(false));
          }}
        >
          {leaving?.owner ? "Grubu kapat" : "Ayrıl"}
        </Button>
      </Sheet>
    </Page>
  );
}

function GroupForm({ mode, onDone }: { mode: "join" | "create"; onDone: () => void }) {
  const { profile } = useData();
  const account = useAccount();
  const [text, setText] = useState("");
  const [member, setMember] = useState(profile.name || account.name);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          await apiJson("grup/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member, [mode === "create" ? "name" : "code"]: text }) });
          toast(mode === "create" ? "Grup kuruldu, kodunu paylaş" : "Gruba katıldın");
          onDone();
        } catch (reason) {
          setError(errorText(reason));
          setBusy(false);
        }
      }}
    >
      <Field label={mode === "create" ? "Grubun adı" : "Katılma kodu"}>
        {(props) => <Input {...props} required className={cn("bg-card", mode === "join" && "uppercase tracking-wider")} maxLength={mode === "create" ? 40 : 12} autoComplete="off" value={text} onChange={(event) => setText(event.target.value)} />}
      </Field>
      <Field label="Grupta görünecek adın" hint="Üyeler bu adı, haftalık süreni ve soru sayını görür.">
        {(props) => <Input {...props} required className="bg-card" maxLength={30} value={member} onChange={(event) => setMember(event.target.value)} />}
      </Field>
      {error && <p role="alert" className="t-sub text-bad">{error}</p>}
      <Button type="submit" size="lg" disabled={busy}>{mode === "create" ? "Kur" : "Katıl"}</Button>
    </form>
  );
}
