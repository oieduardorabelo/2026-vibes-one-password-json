import { z } from "zod";

export const RawItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.string(),
  additional_information: z.string().optional(),
  vault: z.object({
    id: z.string(),
    name: z.string(),
  }),
});

export type RawItem = z.infer<typeof RawItemSchema>;

export const RawItemListSchema = z.array(RawItemSchema);

// Item with account context (added by frontend)
export const ItemSchema = RawItemSchema.extend({
  account: z.string(),
});

export type Item = z.infer<typeof ItemSchema>;

// Full item data returned by get_item
export const FieldInfoSchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string(),
  field_type: z.string(),
  purpose: z.string(),
  section: z.string(),
  concealed: z.boolean(),
  totp: z.string(),
  op_key: z.string(),
});

export type FieldInfo = z.infer<typeof FieldInfoSchema>;

export const UrlInfoSchema = z.object({
  label: z.string(),
  href: z.string(),
  primary: z.boolean(),
});

export type UrlInfo = z.infer<typeof UrlInfoSchema>;

export const ItemDataSchema = z.object({
  title: z.string(),
  category: z.string(),
  fields: z.array(FieldInfoSchema),
  urls: z.array(UrlInfoSchema),
  flat_json: z.record(z.string(), z.string()),
});

export type ItemData = z.infer<typeof ItemDataSchema>;
