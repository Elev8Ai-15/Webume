import { jsonSchema, type JSONSchema7 } from "ai";
import { z } from "zod";

// Import defaults are useful for old database rows but would turn fields
// optional in SDK input schemas. Both adapters need a closed output shape.
// Reapply every Zod constraint to the actual response before using it.
export function structured<T extends z.ZodType>(schema: T) {
  const shape = z.toJSONSchema(schema, {
    target: "draft-7",
    io: "output",
    override({ jsonSchema: node }) {
      for (const key of [
        "default",
        "minimum",
        "maximum",
        "maxLength",
        "minLength",
        "minItems",
        "maxItems",
      ])
        delete node[key];
    },
  });
  return jsonSchema<z.output<T>>(shape as JSONSchema7, {
    validate(value) {
      const parsed = schema.safeParse(value);
      if (!parsed.success) return { success: false, error: parsed.error };
      return { success: true, value: parsed.data };
    },
  });
}
