import { redirect } from "next/navigation";

export default function PublicContractVerifyRootPage() {
  redirect("/contracts/verify/check");
}
