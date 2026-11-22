import { NextResponse, type NextRequest } from "next/server";
import { suggestCategory } from "@/lib/categories/suggest";

export async function GET(request: NextRequest) {
  const title = request.nextUrl.searchParams.get("title")?.slice(0, 120) ?? "";
  const category = title.trim() ? await suggestCategory(title) : null;
  return NextResponse.json({ category: category ? { id: category.id, name: category.name } : null });
}
