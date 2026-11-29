import { redirect } from "next/navigation";

export default async function LegacyAdminBillingRedirect(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const qs = new URLSearchParams();
  qs.set("tab", "adhesion");
  const riderId = sp?.rider_id;
  if (typeof riderId === "string" && riderId) {
    qs.set("rider_id", riderId);
  }
  redirect(`/admin/financial?${qs.toString()}`);
}
