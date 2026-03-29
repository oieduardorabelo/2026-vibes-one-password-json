import { z } from "zod";

export const AccountSchema = z.object({
  url: z.string(),
  email: z.string(),
  user_uuid: z.string(),
  account_uuid: z.string(),
});

export type Account = z.infer<typeof AccountSchema>;

export const AccountListSchema = z.array(AccountSchema);
