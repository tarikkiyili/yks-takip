import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ProgramPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Program</h1>
          <p className="text-muted-foreground">
            Zorluk ve uzunluk derecelerine göre oluşturulan haftalık/aylık
            program önerilerin burada görünecek.
          </p>
        </div>
        <Button disabled>Program Oluştur</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Henüz program yok</CardTitle>
          <CardDescription>
            Program oluşturma özelliği eklendiğinde burada alternatif
            program seçenekleri arasından seçim yapabileceksin.
          </CardDescription>
        </CardHeader>
        <CardContent />
      </Card>
    </div>
  );
}
