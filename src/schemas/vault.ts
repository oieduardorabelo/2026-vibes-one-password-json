import { z } from "zod";

export const RawVaultSchema = z.object({
  id: z.string(),
  name: z.string(),
});

export type RawVault = z.infer<typeof RawVaultSchema>;

export const RawVaultListSchema = z.array(RawVaultSchema);

// Vault with account context (added by frontend)
export const VaultSchema = RawVaultSchema.extend({
  account: z.string(),
});

export type Vault = z.infer<typeof VaultSchema>;
