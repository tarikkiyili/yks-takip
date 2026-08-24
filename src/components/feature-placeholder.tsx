import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type FeaturePlaceholderProps = {
  title: string;
  description: string;
  ideas: string[];
};

export function FeaturePlaceholder({
  title,
  description,
  ideas,
}: FeaturePlaceholderProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Planlanacak alanlar</CardTitle>
          <CardDescription>
            Bu sayfanin detaylarini sonraki adimlarda birlikte netlestirecegiz.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
            {ideas.map((idea) => (
              <li key={idea} className="rounded-md border px-3 py-2">
                {idea}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
