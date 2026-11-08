import type { NextRequest } from "next/server";
import type { Model } from "mongoose";
import { z } from "zod";
import {
  isValidObjectId,
  parseJsonBody,
  requireDelete,
  requireModuleRead,
  requireModuleWrite,
  resolveRouteId,
  type ApiHandler,
  type AuthenticatedHandler,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { formatZodError } from "@/lib/validations";
import type { AppModule } from "@/lib/permissions";
import { audit } from "@/lib/audit";

export interface SimpleCrudConfig<T> {
  model: Model<T>;
  entity: string;
  module: AppModule;
  schema: z.ZodTypeAny;
  updateSchema: z.ZodTypeAny;
  map: (doc: never) => unknown;
  /** Optional hook to apply parsed data onto a document (create/update). */
  apply?: (doc: Record<string, unknown>, data: Record<string, unknown>) => void;
}

/**
 * Standard list/create/get/update/delete handlers for simple catalog
 * entities (greenhouses, seasons, crop cycles, products, units).
 */
export function createSimpleCrud<T>(config: SimpleCrudConfig<T>) {
  const applyData =
    config.apply ??
    ((doc: Record<string, unknown>, data: Record<string, unknown>) => {
      Object.assign(doc, data);
    });

  const list: ApiHandler = requireModuleRead(config.module, async (request: NextRequest) => {
    const search = request.nextUrl.searchParams.get("search")?.trim();
    const filter: Record<string, unknown> = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
      ];
    }
    const docs = await config.model.find(filter).sort({ name: 1 }).lean();
    return jsonSuccess(docs.map((d) => config.map(d as never)));
  });

  const create: AuthenticatedHandler = async (request, _context, session) => {
    const body = await parseJsonBody(request);
    const parsed = config.schema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), { status: 400 });
    }
    const payload: Record<string, unknown> = {};
    applyData(payload, parsed.data as Record<string, unknown>);
    const doc = await config.model.create(payload);
    await audit({
      session,
      action: "create",
      entity: config.entity,
      entityId: String(doc._id),
      after: parsed.data,
    });
    return jsonSuccess(config.map(doc as never), { status: 201 });
  };

  const getOne: AuthenticatedHandler = async (_request, context) => {
    const id = await resolveRouteId(context);
    if (!id || !isValidObjectId(id)) {
      return jsonError(`${config.entity} not found`, { status: 404 });
    }
    const doc = await config.model.findById(id).lean();
    if (!doc) return jsonError(`${config.entity} not found`, { status: 404 });
    return jsonSuccess(config.map(doc as never));
  };

  const update: AuthenticatedHandler = async (request, context, session) => {
    const id = await resolveRouteId(context);
    if (!id || !isValidObjectId(id)) {
      return jsonError(`${config.entity} not found`, { status: 404 });
    }
    const doc = await config.model.findById(id);
    if (!doc) return jsonError(`${config.entity} not found`, { status: 404 });

    const body = await parseJsonBody(request);
    const parsed = config.updateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), { status: 400 });
    }

    const before = doc.toObject();
    applyData(doc as unknown as Record<string, unknown>, parsed.data as Record<string, unknown>);
    await doc.save();
    await audit({
      session,
      action: "update",
      entity: config.entity,
      entityId: id,
      before,
      after: doc.toObject(),
    });
    return jsonSuccess(config.map(doc as never));
  };

  const remove: AuthenticatedHandler = async (_request, context, session) => {
    const id = await resolveRouteId(context);
    if (!id || !isValidObjectId(id)) {
      return jsonError(`${config.entity} not found`, { status: 404 });
    }
    const doc = await config.model.findByIdAndDelete(id);
    if (!doc) return jsonError(`${config.entity} not found`, { status: 404 });
    await audit({
      session,
      action: "delete",
      entity: config.entity,
      entityId: id,
      before: doc.toObject(),
    });
    return jsonSuccess({ id });
  };

  return {
    GET: list,
    POST: requireModuleWrite(config.module, create),
    GET_ONE: requireModuleRead(config.module, getOne),
    PUT: requireModuleWrite(config.module, update),
    DELETE: requireDelete(remove),
  };
}