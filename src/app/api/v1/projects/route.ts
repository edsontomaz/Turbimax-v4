import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db, projects } from "@/db";
import { isProtectedBaseProject } from "@/lib/projectPersistence";

export async function GET() {
  try {
    const rows = await db
      .select({
        id: projects.id,
        code: projects.code,
        docRef: projects.doc_ref,
        model: projects.model,
        client: projects.client,
        topology: projects.topology,
        updatedAt: projects.updated_at,
      })
      .from(projects)
      .orderBy(desc(projects.updated_at));

    return NextResponse.json({
      projects: rows.map((r) => ({
        ...r,
        isProtected: isProtectedBaseProject({ code: r.code, model: r.model }),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Erro ao listar projetos." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      code?: string;
      docRef?: string | null;
      model?: string | null;
      client?: string | null;
      topology?: string | null;
      payload?: unknown;
      payloadJson?: string;
    };

    const code = String(body.code ?? "").trim();
    if (!code) {
      return NextResponse.json({ detail: "Campo 'code' é obrigatório." }, { status: 400 });
    }

    const payloadJson =
      typeof body.payloadJson === "string"
        ? body.payloadJson
        : body.payload !== undefined
          ? JSON.stringify(body.payload)
          : null;

    if (!payloadJson) {
      return NextResponse.json({ detail: "Payload do projeto é obrigatório." }, { status: 400 });
    }

    const existing = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.code, code));
    if (existing.length > 0) {
      return NextResponse.json(
        { detail: `Já existe um projeto com o código '${code}'.` },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const [inserted] = await db
      .insert(projects)
      .values({
        code,
        doc_ref: body.docRef ?? null,
        model: body.model ?? code,
        client: body.client ?? null,
        topology: body.topology ?? null,
        payload_json: payloadJson,
        updated_at: nowIso,
      })
      .returning();

    return NextResponse.json(
      {
        id: inserted.id,
        code: inserted.code,
        docRef: inserted.doc_ref,
        model: inserted.model,
        client: inserted.client,
        topology: inserted.topology,
        updatedAt: inserted.updated_at,
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao criar projeto.";
    const codeErr = (err as { code?: string })?.code;
    const isUnique =
      codeErr === "SQLITE_CONSTRAINT_UNIQUE" ||
      codeErr === "23505" ||
      msg.includes("UNIQUE");
    return NextResponse.json({ detail: msg }, { status: isUnique ? 409 : 500 });
  }
}
