import { getMaintenanceSettings } from "@/lib/services/maintenance.service";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const settings = await getMaintenanceSettings();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#091a33] px-5 py-16 text-white">
      <div className="w-full max-w-2xl text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-teal-300/30 bg-teal-300/10 text-4xl text-teal-300">
          ⚙
        </div>

        <p className="mt-8 text-xs font-extrabold uppercase tracking-[0.3em] text-teal-300">
          Scheduled maintenance
        </p>

        <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-6xl">
          We’ll be back soon.
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-base leading-8 text-slate-300 sm:text-lg">
          {settings.message}
        </p>

        <div className="mx-auto mt-10 h-1.5 w-32 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-2/3 rounded-full bg-teal-400" />
        </div>

        <p className="mt-10 text-sm text-slate-400">
          Thank you for your patience. We appreciate your understanding.
        </p>

        <p className="mt-3 text-xs font-semibold tracking-widest text-slate-500">
          SCHOOL MANAGEMENT PLATFORM
        </p>
      </div>
    </main>
  );
}
