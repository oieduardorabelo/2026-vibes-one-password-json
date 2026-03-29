import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { AccountListSchema, RawVaultListSchema, type Account, type Vault } from "../schemas";
import { useUIStore } from "../stores/ui";

async function prefetchVaults(account: string): Promise<Vault[]> {
  const raw = await invoke<unknown>("list_vaults", { account });
  const parsed = RawVaultListSchema.parse(raw);
  return parsed.map((v) => ({ ...v, account }));
}

export async function fetchAvailableAccounts(): Promise<Account[]> {
  const raw = await invoke<unknown>("list_accounts");
  return AccountListSchema.parse(raw);
}

export function useAccounts() {
  return useQuery({
    queryKey: ["accounts"],
    queryFn: async (): Promise<Account[]> => [],
    initialData: [],
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useAvailableAccounts(enabled = true) {
  return useQuery({
    queryKey: ["availableAccounts"],
    queryFn: fetchAvailableAccounts,
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useConnectAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (account: Account): Promise<Account> => {
      const started = performance.now();
      console.info(`[auth-flow] mutation:authorize:start account=${account.url}`);
      await invoke("authorize_account", { account: account.url });
      console.info(
        `[auth-flow] mutation:authorize:ok account=${account.url} duration_ms=${Math.round(performance.now() - started)}`
      );
      return account;
    },
    onSuccess: async (account) => {
      queryClient.setQueryData<Account[]>(["accounts"], (prev = []) => {
        if (prev.some((a) => a.account_uuid === account.account_uuid)) return prev;
        return [...prev, account];
      });
      queryClient.invalidateQueries({ queryKey: ["availableAccounts"] });

      // Eager-load vaults into cache
      try {
        const vaults = await prefetchVaults(account.url);
        queryClient.setQueryData<Vault[]>(["vaults", account.url], vaults);
      } catch {
        // Non-critical — vaults will load on demand
      }
    },
  });
}

export function useForgetAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (account: string): Promise<void> => {
      await invoke("forget_account", { account });
    },
    onSuccess: (_result, account) => {
      const connected = queryClient.getQueryData<Account[]>(["accounts"]) ?? [];
      const removed = connected.find((a) => a.account_uuid === account || a.url === account);
      const accountUrl = removed?.url ?? account;

      queryClient.setQueryData<Account[]>(["accounts"], (prev = []) =>
        prev.filter((a) => a.account_uuid !== account && a.url !== account)
      );

      if (removed) {
        useUIStore.getState().removeAccount(removed.url, removed.account_uuid);
      }

      // Remove cached vaults and items for this account
      const vaults = queryClient.getQueryData<Vault[]>(["vaults", accountUrl]) ?? [];
      for (const v of vaults) {
        queryClient.removeQueries({ queryKey: ["items", accountUrl, v.id] });
        queryClient.removeQueries({ queryKey: ["item", accountUrl, v.id] });
      }
      queryClient.removeQueries({ queryKey: ["vaults", accountUrl] });

      queryClient.invalidateQueries({ queryKey: ["availableAccounts"] });
    },
  });
}

export function useDisconnectAll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (): Promise<void> => {
      await invoke("signout_all");
    },
    onSuccess: () => {
      useUIStore.getState().resetAll();
      // Set accounts to empty first to trigger the auth gate re-render,
      // then clear all other cached data (vaults, items, etc.)
      queryClient.setQueryData(["accounts"], []);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "accounts" });
      queryClient.invalidateQueries({ queryKey: ["availableAccounts"] });
    },
  });
}
