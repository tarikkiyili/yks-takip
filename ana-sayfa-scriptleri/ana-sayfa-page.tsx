import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { getProgressSummary } from "@/lib/progress";
import { getIncompleteTopicsForSchedule } from "@/lib/schedule-data";
import { buildSchedule } from "@/lib/schedule";

export default async function Home() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const [summary, topics] = await Promise.all([
    getProgressSummary(user.id),
    user.dailyStudyMinutes != null
      ? getIncompleteTopicsForSchedule(user.id)
      : Promise.resolve(null),
  ]);

  const today =
    topics && user.dailyStudyMinutes != null
      ? buildSchedule(topics, "balanced", user.dailyStudyMinutes)[0]
      : null;

  const overviewStats = [
    {
      label: "Genel İlerleme",
      value: summary.overall.percent,
      description: "TYT + AYT toplam",
    },
    {
      label: "TYT İlerleme",
      value: summary.TYT.percent,
      description: "Tüm TYT dersleri",
    },
    {
      label: "AYT İlerleme",
      value: summary.AYT.percent,
      description: "Tüm AYT dersleri",
    },
  ];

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
            {user.dailyStudyMinutes == null
              ? "Günlük çalışma sürenizi belirleyerek program oluşturun."
              : "Dengeli stratejiye göre bugün için önerilen konular."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {user.dailyStudyMinutes == null ? (
            <Button
              size="sm"
              nativeButton={false}
              render={<Link href="/program" />}
            >
              Program Oluştur
            </Button>
          ) : !today ? (
            <p className="text-sm text-muted-foreground">
              Tüm konuları tamamladın! 🎉
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {today.topics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-b-0"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{topic.examType}</Badge>
                    <span className="text-sm text-muted-foreground">
                      {topic.subjectName}
                    </span>
                    <span>{topic.name}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    ~{topic.estimatedMinutes} dk
                  </span>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                className="mt-2 self-start"
                nativeButton={false}
                render={<Link href="/program" />}
              >
                Tüm Programı Gör
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
