import { requireRole } from "@/lib/auth/authorization";
import { db } from "@/prisma/db";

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
  const formattedWhole = whole.toLocaleString("en-NG");
  const symbol = currency === "NGN" ? "₦" : `${currency} `;

  return `${sign}${symbol}${formattedWhole}.${fraction}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatRate(value: string | number) {
  const raw = String(value);
  const formatted = raw.includes(".")
    ? raw.replace(/0+$/, "").replace(/\.$/, "")
    : raw;
  return `${formatted}%`;
}

export default async function CommissionsPage() {
  const session = await requireRole(["PLATFORM_ADMIN"]);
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

  const schoolNames = new Map(
    referredSchools.map((school) => [school.id, school.name]),
  );

  const totalKobo = commissions.reduce(
    (total, commission) =>
      total + toKobo(commission.commissionAmount),
    BigInt(0),
  );

  const pendingKobo = commissions
    .filter((commission) => commission.status === "PENDING")
    .reduce(
      (total, commission) =>
        total + toKobo(commission.commissionAmount),
      BigInt(0),
    );

  const paidKobo = commissions
    .filter((commission) => commission.status === "PAID")
    .reduce(
      (total, commission) =>
        total + toKobo(commission.commissionAmount),
      BigInt(0),
    );

  const sortedCommissions = [...commissions].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() -
      new Date(a.createdAt).getTime(),
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Commissions</h1>
        <p className="mt-1 text-sm text-gray-500">
          Track earnings from schools you referred to the platform.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Total Commissions</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatMoney(totalKobo)}
          </p>
          <p className="mt-1 text-xs text-gray-500">All recorded commissions</p>
        </div>

        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Pending Balance</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {formatMoney(pendingKobo)}
          </p>
          <p className="mt-1 text-xs text-gray-500">Awaiting payout</p>
        </div>

        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Paid Commissions</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {formatMoney(paidKobo)}
          </p>
          <p className="mt-1 text-xs text-gray-500">Successfully paid</p>
        </div>

        <div className="rounded-lg border bg-white p-5">
          <p className="text-sm text-gray-500">Referred Schools</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {referredSchools.length}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Schools attributed to your account
          </p>
        </div>
      </div>

      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            My Referred Schools
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Schools assigned to you by the Platform Owner.
          </p>
        </div>

        <div className="overflow-hidden rounded-lg border bg-white">
          {referredSchools.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">
              No schools have been assigned to your referral account yet.
            </p>
          ) : (
            <div className="divide-y">
              {referredSchools
                .slice()
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((school) => (
                  <div
                    key={school.id}
                    className="flex items-center justify-between gap-4 p-4"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {school.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {school.city || school.state || school.country}
                      </p>
                    </div>
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                      {school.status.replace(/_/g, " ")}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Commission History
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Commissions earned from confirmed subscription payments.
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border bg-white">
          {sortedCommissions.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">
              No commissions have been recorded yet. Commissions will appear
              here when a referred school makes a confirmed subscription
              payment.
            </p>
          ) : (
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    School
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    Payment Amount
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    Rate
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    Commission
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedCommissions.map((commission) => (
                  <tr key={commission.id}>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                      {schoolNames.get(commission.schoolId) ??
                        `School #${commission.schoolId}`}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {formatMoney(
                        toKobo(commission.paymentAmount),
                        commission.currency,
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {formatRate(commission.commissionRate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                      {formatMoney(
                        toKobo(commission.commissionAmount),
                        commission.currency,
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {formatDate(commission.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={
                          commission.status === "PAID"
                            ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
                            : "rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700"
                        }
                      >
                        {commission.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}