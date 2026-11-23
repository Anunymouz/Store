"use server";

import { redirect } from "next/navigation";
import { authRedirectUrl, requireUser } from "@/lib/auth/guards";
import { addRole } from "@/lib/users/onboarding";

/** Lets an onboarded buyer add the SELLER role, then set up what they sell. */
export async function startSelling(): Promise<void> {
  const user = await requireUser("/seller/start");
  if (!user.primaryRole) redirect(authRedirectUrl("role", "/seller/start"));
  await addRole(user.id, "SELLER");
  redirect("/seller/coverage");
}
