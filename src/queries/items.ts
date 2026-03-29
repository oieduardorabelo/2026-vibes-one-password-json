import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { RawItemListSchema, ItemDataSchema, type Item, type ItemData } from "../schemas";

export function useVaultItems(account: string | undefined, vaultId: string | undefined) {
  return useQuery({
    queryKey: ["items", account, vaultId],
    queryFn: async (): Promise<Item[]> => {
      const raw = await invoke<unknown>("list_items", { account: account!, vaultId: vaultId! });
      const parsed = RawItemListSchema.parse(raw);
      return parsed.map((item) => ({ ...item, account: account! }));
    },
    enabled: !!account && !!vaultId,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

export function useItem(account: string | undefined, vaultId: string | undefined, itemId: string | undefined) {
  return useQuery({
    queryKey: ["item", account, vaultId, itemId],
    queryFn: async (): Promise<ItemData> => {
      const raw = await invoke<unknown>("get_item", { account: account!, vaultId: vaultId!, itemId: itemId! });
      return ItemDataSchema.parse(raw);
    },
    enabled: !!account && !!vaultId && !!itemId,
  });
}

export function useUpdateItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      account: string;
      vaultId: string;
      itemId: string;
      originalJson: string;
      editedJson: string;
    }): Promise<ItemData> => {
      const raw = await invoke<unknown>("update_item", params);
      return ItemDataSchema.parse(raw);
    },
    onSuccess: (data, variables) => {
      // Update the item cache
      queryClient.setQueryData(
        ["item", variables.account, variables.vaultId, variables.itemId],
        data
      );
      // Invalidate the vault items list in case titles/categories changed
      queryClient.invalidateQueries({
        queryKey: ["items", variables.account, variables.vaultId],
      });
    },
  });
}
