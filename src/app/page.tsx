import { TodayPage } from "@/components/pages/today";
import { WhenReady } from "@/components/shell/page";

export default function Route() {
  return (
    <WhenReady title="Bugün">
      <TodayPage />
    </WhenReady>
  );
}
