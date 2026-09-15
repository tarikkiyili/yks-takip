import { CalendarView } from "@/components/calendar-view";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";
import { getCalendarEntries } from "@/lib/calendar-data";
import { getIncompleteTopicsForSchedule } from "@/lib/schedule-data";

export default async function TakvimPage() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const [entries, topics] = await Promise.all([
    getCalendarEntries(user.id),
    getIncompleteTopicsForSchedule(user.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Takvim</h1>
        <p className="text-muted-foreground">
          Bir güne ya da genel olarak bir aya, çalışmak istediğin dersleri ve
          konuları işaretle.
        </p>
      </div>

      <CalendarView initialEntries={entries} topics={topics} />
    </div>
  );
}
