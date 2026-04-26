import { NextResponse } from "next/server";

import { importWorkbook } from "@/lib/workbook";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const uploaded = formData.get("file");

    if (!(uploaded instanceof File)) {
      return NextResponse.json({ error: "Upload an .xlsx file first." }, { status: 400 });
    }

    const buffer = new Uint8Array(await uploaded.arrayBuffer());
    const state = await importWorkbook(buffer);

    return NextResponse.json({ state });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
