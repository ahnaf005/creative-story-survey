import { Suspense } from "react";
import { getSettingsData } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { Loading, PageTitle } from "../../_components/ui";
import { SettingsForm } from "./settings-form";

export default function SettingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireAdmin();
  const { settings, models } = await getSettingsData();
  return (
    <>
      <PageTitle>Settings</PageTitle>
      <SettingsForm
        storiesPerParticipant={settings.storiesPerParticipant}
        modelsInPool={settings.modelsInPool ?? models}
        models={models}
      />
    </>
  );
}
