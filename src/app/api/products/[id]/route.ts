import { createSimpleCrud } from "@/lib/simple-crud";
import { mapProduct } from "@/lib/mappers";
import { productSchema } from "@/lib/validations";
import { z } from "zod";
import Product from "@/models/Product";

const crud = createSimpleCrud({
  model: Product,
  entity: "product",
  module: "products",
  schema: productSchema,
  updateSchema: productSchema.partial().extend({ id: z.string().optional() }),
  map: mapProduct,
});

export const GET = crud.GET_ONE;
export const PUT = crud.PUT;
export const DELETE = crud.DELETE;