import { NextResponse } from "next/server";

import { mergeCollectionState } from "@/lib/collection-schema";
import { exportWorkbook } from "@/lib/workbook";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { state?: unknown };
    const state = mergeCollectionState(payload.state);
    const workbook = await exportWorkbook(state);

    return new NextResponse(new Uint8Array(workbook), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="fifa_collection_export.xlsx"',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Export failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
