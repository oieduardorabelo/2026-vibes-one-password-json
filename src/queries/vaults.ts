import { useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { RawVaultListSchema, type Vault } from "../schemas";

export function useVaults(account: string | undefined) {
  return useQuery({
    queryKey: ["vaults", account],
    queryFn: async (): Promise<Vault[]> => {
      const raw = await invoke<unknown>("list_vaults", { account: account! });
      const parsed = RawVaultListSchema.parse(raw);
      return parsed.map((v) => ({ ...v, account: account! }));
    },
    enabled: !!account,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
