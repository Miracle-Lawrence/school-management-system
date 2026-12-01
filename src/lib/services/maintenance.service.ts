import { db } from "@/prisma/db";

const DEFAULT_MAINTENANCE_MESSAGE =
  "Our platform is temporarily undergoing scheduled maintenance. Please check back shortly.";

export async function getMaintenanceSettings(): Promise<{
  enabled: boolean;
  message: string;
}> {
  const settings = await db.orm.public.PlatformSetting.all();
  const currentSettings = settings[0];

  return {
    enabled: currentSettings?.maintenanceMode ?? false,
    message:
      currentSettings?.maintenanceMessage?.trim() ||
      DEFAULT_MAINTENANCE_MESSAGE,
  };
}

export async function isMaintenanceModeEnabled(): Promise<boolean> {
  const settings = await getMaintenanceSettings();
  return settings.enabled;
}
