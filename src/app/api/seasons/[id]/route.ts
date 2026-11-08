import { createSimpleCrud } from "@/lib/simple-crud";
import { mapSeason } from "@/lib/mappers";
import { seasonSchema, seasonUpdateSchema } from "@/lib/validations";
import Season from "@/models/Season";

const crud = createSimpleCrud({
  model: Season,
  entity: "season",
  module: "seasons",
  schema: seasonSchema,
  updateSchema: seasonUpdateSchema,
  map: mapSeason,
});

export const GET = crud.GET_ONE;
export const PUT = crud.PUT;
export const DELETE = crud.DELETE;