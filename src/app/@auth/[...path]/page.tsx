import { AuthSlot } from "@/components/auth/AuthSlot";

/** The auth card over any other page (`/<path>?auth=…`). */
export default function AuthOverPage({ params, searchParams }: { params: Promise<{ path: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <AuthSlot segments={params.then((p) => p.path)} searchParams={searchParams} />;
}
