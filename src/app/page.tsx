import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const overviewStats = [
  { label: "Genel İlerleme", value: 0, description: "TYT + AYT toplam" },
  { label: "TYT İlerleme", value: 0, description: "Tüm TYT dersleri" },
  { label: "AYT İlerleme", value: 0, description: "Tüm AYT dersleri" },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Ana Sayfa</h1>
        <p className="text-muted-foreground">
          Genel ilerleme durumun ve bugünkü program önerin burada görünecek.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {overviewStats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader>
              <CardDescription>{stat.description}</CardDescription>
              <CardTitle className="text-3xl">%{stat.value}</CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={stat.value} />
              <p className="mt-2 text-sm text-muted-foreground">
                {stat.label}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bugünkü Program</CardTitle>
          <CardDescription>
            Haftalık/aylık program özelliği eklendiğinde burada görünecek.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Henüz bir program oluşturulmadı.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
