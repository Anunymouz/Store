import { AuthSlot } from "@/components/auth/AuthSlot";

/** The auth card over the home page (`/?auth=…`). */
export default function AuthAtHome({ searchParams }: PageProps<"/">) {
  return <AuthSlot searchParams={searchParams} />;
}
