import { participantsCsv, responsesCsv } from "@/lib/admin-data";
import { getAdmin } from "@/lib/auth";

const FILES: Record<string, () => Promise<string>> = {
  "responses_long.csv": responsesCsv,
  "participants.csv": participantsCsv,
};

export async function GET(_request: Request, { params }: RouteContext<"/api/admin/export/[file]">) {
  if (!(await getAdmin())) return new Response("Unauthorized", { status: 401 });
  const { file } = await params;
  const build = FILES[file];
  if (!build) return new Response("Not found", { status: 404 });
  return new Response(await build(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "no-store",
    },
  });
}
