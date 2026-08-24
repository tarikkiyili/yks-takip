import { SettingsForm } from "@/components/settings-form";
import { getOrCreateCurrentUser } from "@/lib/get-current-user";

export default async function AyarlarPage() {
  const user = await getOrCreateCurrentUser();
  if (!user) return null;

  return (
    <SettingsForm
      initialExamTrack={user.examTrack}
      initialThemeColorHex={user.themeColorHex}
      initialThemeMode={user.themeMode}
    />
  );
}
