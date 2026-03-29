import { create } from "zustand";

interface UIState {
  // Sidebar state
  expandedAccounts: Set<string>; // account_uuid set
  expandedVaults: Set<string>; // "account::vaultId" set

  // Selection state
  selectedAccountUrl: string | null;
  selectedVaultId: string | null;
  selectedVaultAccount: string | null;
  selectedItemId: string | null;
  selectedItemVaultId: string | null;
  selectedItemAccount: string | null;

  // Actions
  toggleAccount: (accountUuid: string) => void;
  expandAccount: (accountUuid: string) => void;
  toggleVault: (key: string) => void;
  expandVault: (key: string) => void;

  selectAccount: (accountUrl: string) => void;
  selectVault: (account: string, vaultId: string) => void;
  selectItem: (account: string, vaultId: string, itemId: string) => void;
  clearSelection: () => void;

  // Cleanup
  removeAccount: (accountUrl: string, accountUuid: string) => void;
  resetAll: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  expandedAccounts: new Set(),
  expandedVaults: new Set(),
  selectedAccountUrl: null,
  selectedVaultId: null,
  selectedVaultAccount: null,
  selectedItemId: null,
  selectedItemVaultId: null,
  selectedItemAccount: null,

  toggleAccount: (accountUuid) =>
    set((state) => {
      const next = new Set(state.expandedAccounts);
      if (next.has(accountUuid)) next.delete(accountUuid);
      else next.add(accountUuid);
      return { expandedAccounts: next };
    }),

  expandAccount: (accountUuid) =>
    set((state) => {
      const next = new Set(state.expandedAccounts);
      next.add(accountUuid);
      return { expandedAccounts: next };
    }),

  toggleVault: (key) =>
    set((state) => {
      const next = new Set(state.expandedVaults);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return { expandedVaults: next };
    }),

  expandVault: (key) =>
    set((state) => {
      const next = new Set(state.expandedVaults);
      next.add(key);
      return { expandedVaults: next };
    }),

  selectAccount: (accountUrl) =>
    set({
      selectedAccountUrl: accountUrl,
      selectedVaultId: null,
      selectedVaultAccount: null,
      selectedItemId: null,
      selectedItemVaultId: null,
      selectedItemAccount: null,
    }),

  selectVault: (account, vaultId) =>
    set({
      selectedAccountUrl: null,
      selectedVaultId: vaultId,
      selectedVaultAccount: account,
      selectedItemId: null,
      selectedItemVaultId: null,
      selectedItemAccount: null,
    }),

  selectItem: (account, vaultId, itemId) =>
    set({
      selectedAccountUrl: null,
      selectedVaultId: null,
      selectedVaultAccount: null,
      selectedItemId: itemId,
      selectedItemVaultId: vaultId,
      selectedItemAccount: account,
    }),

  clearSelection: () =>
    set({
      selectedAccountUrl: null,
      selectedVaultId: null,
      selectedVaultAccount: null,
      selectedItemId: null,
      selectedItemVaultId: null,
      selectedItemAccount: null,
    }),

  removeAccount: (accountUrl, accountUuid) =>
    set((state) => {
      const expandedAccounts = new Set(state.expandedAccounts);
      expandedAccounts.delete(accountUuid);

      const expandedVaults = new Set(state.expandedVaults);
      for (const key of expandedVaults) {
        if (key.startsWith(accountUrl + "::")) expandedVaults.delete(key);
      }

      // Clear selection if it was in this account
      const clearItem = state.selectedItemAccount === accountUrl;
      const clearVault = state.selectedVaultAccount === accountUrl;
      const clearAccount = state.selectedAccountUrl === accountUrl;

      return {
        expandedAccounts,
        expandedVaults,
        ...(clearItem
          ? {
              selectedItemId: null,
              selectedItemVaultId: null,
              selectedItemAccount: null,
            }
          : {}),
        ...(clearVault
          ? { selectedVaultId: null, selectedVaultAccount: null }
          : {}),
        ...(clearAccount ? { selectedAccountUrl: null } : {}),
      };
    }),

  resetAll: () =>
    set({
      expandedAccounts: new Set(),
      expandedVaults: new Set(),
      selectedAccountUrl: null,
      selectedVaultId: null,
      selectedVaultAccount: null,
      selectedItemId: null,
      selectedItemVaultId: null,
      selectedItemAccount: null,
    }),
}));
