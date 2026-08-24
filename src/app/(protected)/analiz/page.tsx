import { AnalyticsDashboard } from "@/components/analytics-dashboard";
import { getAnalyticsData } from "@/lib/analytics";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";

export default async function AnalizPage() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  const data = await getAnalyticsData(user.id);
  return <AnalyticsDashboard data={data} />;
}
