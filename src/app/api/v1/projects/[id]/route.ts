import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db, projects } from "@/db";
import { isProtectedBaseProject } from "@/lib/projectPersistence";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function findProjectByIdOrCode(idOrCode: string) {
  const numericId = Number(idOrCode);
  if (Number.isInteger(numericId) && numericId > 0) {
    const [byId] = await db.select().from(projects).where(eq(projects.id, numericId));
    if (byId) return byId;
  }
  const [byCode] = await db.select().from(projects).where(eq(projects.code, idOrCode));
  return byCode ?? null;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const row = await findProjectByIdOrCode(id);
    if (!row) {
      return NextResponse.json({ detail: "Projeto não encontrado." }, { status: 404 });
    }

    let payload: unknown = null;
    try {
      payload = JSON.parse(row.payload_json);
    } catch {
      payload = null;
    }

    return NextResponse.json({
      id: row.id,
      code: row.code,
      docRef: row.doc_ref,
      model: row.model,
      client: row.client,
      topology: row.topology,
      isProtected: isProtectedBaseProject({ code: row.code, model: row.model }),
      payload,
      updatedAt: row.updated_at,
    });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Erro ao carregar projeto." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id: idParam } = await context.params;
    const existing = await findProjectByIdOrCode(idParam);
    if (!existing) {
      return NextResponse.json({ detail: "Projeto não encontrado." }, { status: 404 });
    }
    if (isProtectedBaseProject({ code: existing.code, model: existing.model })) {
      return NextResponse.json(
        {
          detail: `O projeto base '${existing.model || existing.code}' é protegido contra sobrescrita. Salve como um novo projeto.`,
        },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      docRef?: string | null;
      model?: string | null;
      client?: string | null;
      topology?: string | null;
      payload?: unknown;
      payloadJson?: string;
    };

    const updates: Partial<typeof projects.$inferInsert> = {
      updated_at: new Date().toISOString(),
    };
    if (body.docRef !== undefined) updates.doc_ref = body.docRef;
    if (body.model !== undefined) updates.model = body.model;
    if (body.client !== undefined) updates.client = body.client;
    if (body.topology !== undefined) updates.topology = body.topology;
    if (typeof body.payloadJson === "string") {
      updates.payload_json = body.payloadJson;
    } else if (body.payload !== undefined) {
      updates.payload_json = JSON.stringify(body.payload);
    }

    const [updated] = await db
      .update(projects)
      .set(updates)
      .where(eq(projects.id, existing.id))
      .returning();

    return NextResponse.json({
      id: updated.id,
      code: updated.code,
      docRef: updated.doc_ref,
      model: updated.model,
      client: updated.client,
      topology: updated.topology,
      updatedAt: updated.updated_at,
    });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Erro ao atualizar projeto." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id: idParam } = await context.params;
    const existing = await findProjectByIdOrCode(idParam);
    if (!existing) {
      return NextResponse.json({ detail: "Projeto não encontrado." }, { status: 404 });
    }
    if (isProtectedBaseProject({ code: existing.code, model: existing.model })) {
      return NextResponse.json(
        {
          detail: `O projeto base '${existing.model || existing.code}' é protegido e não pode ser excluído.`,
        },
        { status: 403 }
      );
    }

    await db.delete(projects).where(eq(projects.id, existing.id));
    return NextResponse.json({ deleted: true, id: existing.id });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Erro ao excluir projeto." },
      { status: 500 }
    );
  }
}
