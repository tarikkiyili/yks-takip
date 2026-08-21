import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const placeholderSubjects = [
  { name: "Türkçe", exam: "TYT" },
  { name: "Matematik", exam: "TYT" },
  { name: "Sosyal Bilimler", exam: "TYT" },
  { name: "Fen Bilimleri", exam: "TYT" },
  { name: "Matematik", exam: "AYT" },
  { name: "Fizik", exam: "AYT" },
  { name: "Kimya", exam: "AYT" },
  { name: "Biyoloji", exam: "AYT" },
  { name: "Edebiyat", exam: "AYT" },
];

export default function DerslerPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dersler</h1>
        <p className="text-muted-foreground">
          TYT ve AYT derslerini görüntüle, konulara gir ve ilerlemeni takip et.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {placeholderSubjects.map((subject) => (
          <Card key={`${subject.exam}-${subject.name}`}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{subject.name}</CardTitle>
                <Badge variant="secondary">{subject.exam}</Badge>
              </div>
              <CardDescription>Konular yakında listelenecek</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">%0 tamamlandı</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
