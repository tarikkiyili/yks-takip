import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Page } from "@/components/shell/page";
import { Card } from "@/components/ui/surface";

export const metadata: Metadata = { title: "Gizlilik" };

const ISSUES = "https://github.com/tarikkiyili/yks-takip/issues";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="t-title mb-2 px-1">{title}</h2>
      <Card className="t-sub flex flex-col gap-3 p-4 [&_li]:ml-5 [&_li]:list-disc [&_li]:py-0.5">{children}</Card>
    </section>
  );
}

export default function Route() {
  return (
    <Page title="Gizlilik" subtitle="Hangi bilgin nerede durur, nasıl silersin">
      <div className="flex max-w-2xl flex-col gap-8">
        <Part title="Hesapsız kullanırsan">
          <p>Kayıtların yalnızca tarayıcında durur. Adın, notların, denemelerin ve fotoğrafların hiçbir sunucuya gönderilmez. Giriş düğmesi çalışabilsin diye Clerk&apos;in dosyaları yüklenir; bu sırada Clerk her site gibi internet adresini görür.</p>
        </Part>
        <Part title="Hesap açarsan">
          <p>Kayıtlarını bütün cihazlarında açabilmek ve kaybolmalarını önlemek için şunlar saklanır:</p>
          <ul>
            <li>E-posta adresin ve hesabındaki adın</li>
            <li>Uygulamaya yazdıkların: konular, program, çalışma süreleri, sorular, denemeler, hedefler, diploma notun, notların ve eklediğin soru fotoğrafları</li>
            <li>Son 14 günün yedeği</li>
          </ul>
          <p>Reklam yok, izleme yok. Bilgilerin satılmaz ve başka amaçla kullanılmaz.</p>
        </Part>
        <Part title="Bilgilerini kimler işler">
          <p>Sunucular yurt dışındadır. Hesap açtığında bilgilerin şu hizmetlerde tutulur:</p>
          <ul>
            <li>Clerk: giriş, e-posta ve ad</li>
            <li>Neon: uygulamaya yazdığın kayıtlar ve fotoğraflar</li>
            <li>Vercel: sitenin yayını</li>
          </ul>
          <p>Bunu istemiyorsan uygulamayı hesapsız, bütün çalışma özellikleriyle kullanabilirsin.</p>
        </Part>
        <Part title="Başkaları ne görür">
          <ul>
            <li>Bir gruba katılırsan üyeler yalnızca gruba yazdığın adı, bu haftaki süreni ve soru sayını görür.</li>
            <li>Paylaşım bağlantısı açarsan bağlantıyı bilen herkes adını, ilerlemeni, sürelerini ve son denemelerini görür. Notların ve fotoğrafların görünmez. Bağlantıyı istediğin an kapatabilirsin.</li>
          </ul>
        </Part>
        <Part title="Silme ve hakların">
          <p>Ayarlar sayfasından kayıtlarını dosya olarak indirebilir, hesabını ve hesaptaki bütün kayıtlarını kalıcı olarak silebilirsin. Geriye yalnızca, öteki cihazlarının silindiğini anlaması için içi boş bir hesap numarası kalır.</p>
          <p>Çıkış yaparken hesabına gönderilememiş kaydın kaldıysa kaybolmasın diye bu cihazda saklanır ve yeniden giriş yapınca geri gelir.</p>
          <p>6698 sayılı kanunun 11. maddesi gereği bilgilerinin işlenip işlenmediğini öğrenme, düzeltilmesini ve silinmesini isteme hakkın var. Bunun için <a className="font-medium text-accent-ink underline underline-offset-2" href={ISSUES} target="_blank" rel="noreferrer">GitHub sayfasından</a> ulaşabilirsin. Orada yazdıkların herkese açıktır, kişisel bilgi yazma.</p>
          <p>15 yaşından küçüksen hesabı bir ebeveyninle birlikte aç.</p>
        </Part>
      </div>
    </Page>
  );
}
