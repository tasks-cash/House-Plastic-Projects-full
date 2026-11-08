import { createSimpleCrud } from "@/lib/simple-crud";
import { mapCropCycle } from "@/lib/mappers";
import { cropCycleSchema, cropCycleUpdateSchema } from "@/lib/validations";
import CropCycle from "@/models/CropCycle";

const crud = createSimpleCrud({
  model: CropCycle,
  entity: "crop-cycle",
  module: "crop-cycles",
  schema: cropCycleSchema,
  updateSchema: cropCycleUpdateSchema,
  map: mapCropCycle,
});

export const GET = crud.GET;
export const POST = crud.POST;