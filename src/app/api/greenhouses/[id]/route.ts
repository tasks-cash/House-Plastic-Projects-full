import { createSimpleCrud } from "@/lib/simple-crud";
import { mapGreenhouse } from "@/lib/mappers";
import { greenhouseSchema, greenhouseUpdateSchema } from "@/lib/validations";
import Greenhouse from "@/models/Greenhouse";

const crud = createSimpleCrud({
  model: Greenhouse,
  entity: "greenhouse",
  module: "greenhouses",
  schema: greenhouseSchema,
  updateSchema: greenhouseUpdateSchema,
  map: mapGreenhouse,
});

export const GET = crud.GET_ONE;
export const PUT = crud.PUT;
export const DELETE = crud.DELETE;