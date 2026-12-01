import Link from "next/link";
import { requireRole } from "@/lib/auth/authorization";
import { db } from "@/prisma/db";

export default async function DashboardPage() {
  const session = await requireRole(["PLATFORM_OWNER", "PLATFORM_ADMIN"]);

  if (session.user.role === "PLATFORM_ADMIN") {
    const adminId = Number(session.user.id);

    if (!Number.isSafeInteger(adminId) || adminId <= 0) {
      throw new Error("Invalid Platform Admin account.");
    }

    const [commissions, referredSchools] = await Promise.all([
      db.orm.public.PlatformAdminCommission.where((commission) =>
        commission.adminId.eq(adminId),
      ).all(),
      db.orm.public.School.where((school) =>
        school.referredByAdminId.eq(adminId),
      ).all(),
    ]);

    const pendingCount = commissions.filter(
      (commission) => commission.status === "PENDING",
    ).length;

    const paidCount = commissions.filter(
      (commission) => commission.status === "PAID",
    ).length;

    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Overview</h1>
          <p className="mt-1 text-sm text-gray-500">
            Track your referred schools and commission activity.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-lg border bg-white p-5">
            <p className="text-sm text-gray-500">Referred Schools</p>
            <p className="mt-2 text-3xl font-bold">{referredSchools.length}</p>
          </div>

          <div className="rounded-lg border bg-white p-5">
            <p className="text-sm text-gray-500">Pending Commissions</p>
            <p className="mt-2 text-3xl font-bold">{pendingCount}</p>
          </div>

          <div className="rounded-lg border bg-white p-5">
            <p className="text-sm text-gray-500">Paid Commissions</p>
            <p className="mt-2 text-3xl font-bold">{paidCount}</p>
          </div>
        </div>

        <div className="mt-6 rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold">Commission Dashboard</h2>
          <p className="mt-2 text-sm text-gray-500">
            View your commission earnings, payment history, referred schools,
            and payout status.
          </p>
          <Link
            href="/dashboard/commissions"
            className="mt-4 inline-flex rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            View My Commissions
          </Link>
        </div>
      </div>
    );
  }
  const [schools, students, teachers, activeSchools] = await Promise.all([
    db.orm.public.School.all(),
    db.orm.public.Student.all(),
    db.orm.public.Teacher.all(),
    db.orm.public.School.where((school) => school.status.eq("ACTIVE")).all(),
  ]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Overview</h1>

        <p className="mt-1 text-sm text-gray-500">
          Monitor and manage your school management platform.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Total Schools</p>
          <p className="mt-2 text-3xl font-bold">{schools.length}</p>
        </div>

        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Total Students</p>
          <p className="mt-2 text-3xl font-bold">{students.length}</p>
        </div>

        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Total Teachers</p>
          <p className="mt-2 text-3xl font-bold">{teachers.length}</p>
        </div>

        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Active Schools</p>
          <p className="mt-2 text-3xl font-bold">{activeSchools.length}</p>
        </div>
      </div>

      <div className="mt-6 rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Getting Started</h2>

        <p className="mt-2 text-sm text-gray-500">
          Your platform is ready. Start by registering and configuring your
          schools.
        </p>
      </div>
    </div>
  );
}
