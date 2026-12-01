import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/authorization";
import { db } from "@/prisma/db";

export const dynamic = "force-dynamic";

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

function toKobo(value: string | number): bigint {
  const raw = String(value);
  const match = raw.match(/^(-?)(\d+)(?:\.(\d*))?$/);

  if (!match) {
    throw new Error(`Invalid monetary value: ${raw}`);
  }

  const sign = match[1] === "-" ? -BigInt(1) : BigInt(1);
  const whole = BigInt(match[2]);
  const fraction = BigInt((match[3] ?? "").padEnd(2, "0").slice(0, 2));

  return sign * (whole * BigInt(100) + fraction);
}

function formatMoney(amountKobo: bigint, currency = "NGN") {
  const sign = amountKobo < BigInt(0) ? "-" : "";
  const absolute = amountKobo < BigInt(0) ? -amountKobo : amountKobo;
  const whole = absolute / BigInt(100);
  const fraction = (absolute % BigInt(100)).toString().padStart(2, "0");
  const symbol = currency === "NGN" ? "₦" : `${currency} `;

  return `${sign}${symbol}${whole.toLocaleString("en-NG")}.${fraction}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatRate(value: string | number) {
  const raw = String(value);
  const formatted = raw.includes(".")
    ? raw.replace(/0+$/, "").replace(/\.$/, "")
    : raw;

  return `${formatted}%`;
}

function statusStyle(status: string) {
  return status === "PAID"
    ? "bg-emerald-50 text-emerald-700"
    : "bg-amber-50 text-amber-700";
}

async function markCommissionPaid(formData: FormData) {
  "use server";

  const session = await requireRole(["PLATFORM_OWNER"]);
  const commissionIdValue = formData.get("commissionId");
  const referenceValue = formData.get("payoutReference");
  const paidAtValue = formData.get("paidAt");

  if (
    typeof commissionIdValue !== "string" ||
    !/^\d+$/.test(commissionIdValue)
  ) {
    throw new Error("Select a valid commission.");
  }

  const commissionId = Number(commissionIdValue);
  const paidById = Number(session.user.id);

  if (
    !Number.isSafeInteger(commissionId) ||
    commissionId <= 0 ||
    !Number.isSafeInteger(paidById) ||
    paidById <= 0
  ) {
    throw new Error("Invalid payout details.");
  }

  const payoutReference =
    typeof referenceValue === "string" ? referenceValue.trim() : "";

  if (!payoutReference || payoutReference.length > 200) {
    throw new Error("Enter a payout reference of up to 200 characters.");
  }

  if (
    typeof paidAtValue !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(paidAtValue)
  ) {
    throw new Error("Enter a valid payout date.");
  }

  const paidAtDate = new Date(`${paidAtValue}T00:00:00.000Z`);

  if (
    Number.isNaN(paidAtDate.getTime()) ||
    paidAtDate.toISOString().slice(0, 10) !== paidAtValue
  ) {
    throw new Error("Enter a valid payout date.");
  }

  await db.transaction(async (tx) => {
    const commission = await tx.orm.public.PlatformAdminCommission.where({
      id: commissionId,
    }).first();

    if (!commission) {
      throw new Error("Commission record not found.");
    }

    if (commission.status !== "PENDING") {
      throw new Error("This commission has already been paid.");
    }

    // Acquire a row lock before changing the payout status.
    await tx.orm.public.PlatformAdminCommission.where({
      id: commissionId,
    }).update({
      status: commission.status,
    });

    // Recheck the status after acquiring the lock.
    const lockedCommission =
      await tx.orm.public.PlatformAdminCommission.where({
        id: commissionId,
      }).first();

    if (!lockedCommission || lockedCommission.status !== "PENDING") {
      throw new Error("This commission is no longer pending.");
    }

    await tx.orm.public.PlatformAdminCommission.where({
      id: commissionId,
    }).update({
      status: "PAID",
      payoutReference,
      paidAt: paidAtDate.toISOString(),
      paidById,
      updatedAt: new Date().toISOString(),
    });
  });

  redirect("/dashboard/commission-payouts?paid=1");
}

export default async function CommissionPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{
    adminId?: string;
    schoolId?: string;
    status?: string;
    paid?: string;
  }>;
}) {
  await requireRole(["PLATFORM_OWNER"]);

  const params = await searchParams;

  const selectedAdminId =
    params.adminId && /^\d+$/.test(params.adminId)
      ? Number(params.adminId)
      : null;

  const selectedSchoolId =
    params.schoolId && /^\d+$/.test(params.schoolId)
      ? Number(params.schoolId)
      : null;

  const selectedStatus =
    params.status === "PENDING" || params.status === "PAID"
      ? params.status
      : "ALL";

  const [commissions, users, schools, payments] = await Promise.all([
    db.orm.public.PlatformAdminCommission.all(),
    db.orm.public.User.all(),
    db.orm.public.School.all(),
    db.orm.public.PlatformSubscriptionPayment.all(),
  ]);

  const platformAdmins = users
    .filter((user) => user.role === "PLATFORM_ADMIN")
    .sort((a, b) => (a.name ?? a.email).localeCompare(b.name ?? b.email));

  const schoolMap = new Map(
    schools.map((school) => [school.id, school]),
  );
  const userMap = new Map(users.map((user) => [user.id, user]));
  const paymentMap = new Map(
    payments.map((payment) => [payment.id, payment]),
  );

  const filteredCommissions = commissions
    .filter(
      (commission) =>
        selectedAdminId === null || commission.adminId === selectedAdminId,
    )
    .filter(
      (commission) =>
        selectedSchoolId === null || commission.schoolId === selectedSchoolId,
    )
    .filter(
      (commission) =>
        selectedStatus === "ALL" || commission.status === selectedStatus,
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime(),
    );

  const pendingCommissions = commissions.filter(
    (commission) => commission.status === "PENDING",
  );
  const paidCommissions = commissions.filter(
    (commission) => commission.status === "PAID",
  );

  const pendingTotal = pendingCommissions.reduce(
    (total, commission) =>
      total + toKobo(commission.commissionAmount),
    BigInt(0),
  );

  const paidTotal = paidCommissions.reduce(
    (total, commission) =>
      total + toKobo(commission.commissionAmount),
    BigInt(0),
  );

  return (
    <main className="mx-auto max-w-7xl space-y-7">
      <header>
        <Link
          href="/dashboard"
          className="text-sm font-medium text-slate-500 transition hover:text-slate-900"
        >
          ← Dashboard
        </Link>

        <div className="mt-4">
          <p className="text-sm font-medium text-slate-500">
            Platform Finance
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Commission Payouts
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Review commissions earned by Platform Admins, track outstanding
            payouts, and record completed transfers.
          </p>
        </div>
      </header>

      {params.paid === "1" && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          Commission payout recorded successfully.
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Commissions</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {commissions.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Pending Payouts</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {formatMoney(pendingTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pendingCommissions.length} awaiting payment
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Paid Commissions</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {formatMoney(paidTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {paidCommissions.length} paid records
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Platform Admins</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {platformAdmins.length}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900">
            Filter Commission Records
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Narrow the ledger by referring administrator, school, or payout status.
          </p>
        </div>

        <form method="GET" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label htmlFor="adminId" className={labelClass}>
              Platform Admin
            </label>
            <select
              id="adminId"
              name="adminId"
              defaultValue={selectedAdminId?.toString() ?? ""}
              className={inputClass}
            >
              <option value="">All Platform Admins</option>
              {platformAdmins.map((admin) => (
                <option key={admin.id} value={admin.id}>
                  {admin.name ?? admin.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="schoolId" className={labelClass}>
              School
            </label>
            <select
              id="schoolId"
              name="schoolId"
              defaultValue={selectedSchoolId?.toString() ?? ""}
              className={inputClass}
            >
              <option value="">All Schools</option>
              {schools
                .slice()
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="status" className={labelClass}>
              Payout Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue={selectedStatus}
              className={inputClass}
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-[#071d3a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#102f55]"
            >
              Apply Filters
            </button>
            <Link
              href="/dashboard/commission-payouts"
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Commission Ledger
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {filteredCommissions.length} record(s) match the selected filters.
          </p>
        </div>

        {filteredCommissions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No commission records match these filters.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredCommissions.map((commission) => {
              const admin = userMap.get(commission.adminId);
              const school = schoolMap.get(commission.schoolId);
              const payment = paymentMap.get(commission.paymentId);
              const paidBy = commission.paidById
                ? userMap.get(commission.paidById)
                : null;

              return (
                <article
                  key={commission.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {school?.name ?? `School #${commission.schoolId}`}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Referred by {admin?.name ?? admin?.email ?? `Admin #${commission.adminId}`}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(commission.status)}`}
                    >
                      {commission.status}
                    </span>
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div>
                      <p className="text-xs text-slate-500">Original Payment</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {formatMoney(
                          toKobo(commission.paymentAmount),
                          commission.currency,
                        )}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Payment #{commission.paymentId}
                        {payment?.paymentReference
                          ? ` · ${payment.paymentReference}`
                          : ""}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Commission Rate</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {formatRate(commission.commissionRate)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Commission Earned</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {formatMoney(
                          toKobo(commission.commissionAmount),
                          commission.currency,
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Earned Date</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {formatDate(commission.createdAt)}
                      </p>
                    </div>
                  </div>

                  {commission.status === "PENDING" ? (
                    <form
                      action={markCommissionPaid}
                      className="mt-5 grid gap-4 rounded-lg border border-amber-100 bg-amber-50/50 p-4 sm:grid-cols-3"
                    >
                      <input
                        type="hidden"
                        name="commissionId"
                        value={commission.id}
                      />

                      <div>
                        <label
                          htmlFor={`reference-${commission.id}`}
                          className={labelClass}
                        >
                          Payout Reference
                        </label>
                        <input
                          id={`reference-${commission.id}`}
                          name="payoutReference"
                          type="text"
                          required
                          maxLength={200}
                          placeholder="Bank transfer reference"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`paidAt-${commission.id}`}
                          className={labelClass}
                        >
                          Payout Date
                        </label>
                        <input
                          id={`paidAt-${commission.id}`}
                          name="paidAt"
                          type="date"
                          required
                          defaultValue={new Date().toISOString().slice(0, 10)}
                          className={inputClass}
                        />
                      </div>

                      <div className="flex items-end">
                        <button
                          type="submit"
                          className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                        >
                          Mark as Paid
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="mt-5 grid gap-3 rounded-lg border border-emerald-100 bg-emerald-50/50 p-4 sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-slate-500">Payout Reference</p>
                        <p className="mt-1 break-all text-sm font-medium text-slate-900">
                          {commission.payoutReference || "Not recorded"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Payout Date</p>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {formatDate(commission.paidAt)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Processed By</p>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {paidBy?.name ?? paidBy?.email ?? "Unknown"}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}