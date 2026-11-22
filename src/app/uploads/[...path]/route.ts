import { readFile } from "node:fs/promises";
import path from "node:path";
import { resolveUploadPath } from "@/lib/images/local";
import { EXTENSION_MIMES } from "@/lib/images/store";

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await ctx.params;
  const full = resolveUploadPath(path.resolve("./uploads"), segments);
  if (!full) return notFound();
  const mime = EXTENSION_MIMES[path.extname(full).slice(1).toLowerCase()];
  if (!mime) return notFound();
  try {
    const data = await readFile(full);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": mime,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return notFound();
  }
}
