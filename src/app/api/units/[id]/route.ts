import { createSimpleCrud } from "@/lib/simple-crud";
import { mapUnit } from "@/lib/mappers";
import { unitSchema } from "@/lib/validations";
import { z } from "zod";
import Unit from "@/models/Unit";

const crud = createSimpleCrud({
  model: Unit,
  entity: "unit",
  module: "products",
  schema: unitSchema,
  updateSchema: unitSchema.partial().extend({ id: z.string().optional() }),
  map: mapUnit,
});

export const GET = crud.GET_ONE;
export const PUT = crud.PUT;
export const DELETE = crud.DELETE;