import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { RawVaultListSchema, RawItemListSchema, type Item, type Vault } from "../schemas";
import { useAccounts } from "./accounts";

export function useAllVaults() {
  const { data: accounts = [] } = useAccounts();

  const vaultQueries = useQueries({
    queries: accounts.map((acct) => ({
      queryKey: ["vaults", acct.url],
      queryFn: async (): Promise<Vault[]> => {
        const raw = await invoke<unknown>("list_vaults", { account: acct.url });
        const parsed = RawVaultListSchema.parse(raw);
        return parsed.map((v) => ({ ...v, account: acct.url }));
      },
      staleTime: 5 * 60 * 1000,
    })),
  });

  const vaults = useMemo(
    () => vaultQueries.flatMap((q) => q.data ?? []),
    [vaultQueries]
  );

  const isLoading = vaultQueries.some((q) => q.isLoading);

  return { vaults, isLoading };
}

export function useAllItems() {
  const { vaults, isLoading: vaultsLoading } = useAllVaults();

  const itemQueries = useQueries({
    queries: vaults.map((vault) => ({
      queryKey: ["items", vault.account, vault.id],
      queryFn: async (): Promise<Item[]> => {
        const raw = await invoke<unknown>("list_items", {
          account: vault.account,
          vaultId: vault.id,
        });
        const parsed = RawItemListSchema.parse(raw);
        return parsed.map((item) => ({ ...item, account: vault.account }));
      },
      staleTime: 2 * 60 * 1000,
    })),
  });

  const items = useMemo(
    () => itemQueries.flatMap((q) => q.data ?? []),
    [itemQueries]
  );

  const isLoading = vaultsLoading || itemQueries.some((q) => q.isLoading);

  return { items, isLoading };
}
