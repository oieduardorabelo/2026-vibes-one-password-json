import { useEffect } from "react";
import { useNavigate, useMatches } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { cn } from "../utils/cn";
import { useUIStore } from "../stores/ui";
import { useAccounts } from "../queries/accounts";
import { useVaults } from "../queries/vaults";
import { useVaultItems } from "../queries/items";

function VaultItemsList({ account, vaultId }: { account: string; vaultId: string }) {
  const navigate = useNavigate();
  const { selectedItemId, selectedItemVaultId, selectedItemAccount } = useUIStore();
  const { data: items, isLoading } = useVaultItems(account, vaultId);

  if (isLoading) {
    return (
      <li className="py-2 px-3 flex justify-center">
        <span className="spinner spinner-sm" />
      </li>
    );
  }

  if (!items || items.length === 0) {
    return <li className="py-1.5 px-3 text-xs text-dim">No items</li>;
  }

  const sorted = [...items].sort((a, b) => a.title.localeCompare(b.title));

  return (
    <>
      {sorted.map((item) => {
        const isActive =
          selectedItemId === item.id &&
          selectedItemVaultId === vaultId &&
          selectedItemAccount === account;
        return (
          <li
            key={item.id}
            className={cn(
              "relative py-1 px-3 text-xs text-body rounded-lg cursor-pointer truncate",
              "transition-all duration-200 hover:bg-accent/8 hover:text-bright",
              "before:absolute before:left-[-8px] before:top-1/2 before:w-2 before:h-px before:bg-rule",
              isActive && "bg-accent/10 text-accent"
            )}
            onClick={() => {
              useUIStore.getState().selectItem(account, vaultId, item.id);
              navigate({
                to: "/accounts/$accountUrl/vaults/$vaultId/items/$itemId",
                params: { accountUrl: encodeURIComponent(account), vaultId, itemId: item.id },
              });
            }}
          >
            {item.title}
          </li>
        );
      })}
    </>
  );
}

function AccountVaults({ account }: { account: { url: string; account_uuid: string } }) {
  const navigate = useNavigate();
  const { expandedVaults, selectedVaultId, selectedVaultAccount, selectedItemId, toggleVault, expandVault } =
    useUIStore();
  const { data: vaults = [] } = useVaults(account.url);
  const sortedVaults = [...vaults].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <ul className="list-none px-2 pb-2 relative before:absolute before:left-5 before:top-0 before:bottom-2 before:w-px before:bg-rule">
      {sortedVaults.map((v) => {
        const key = `${v.account}::${v.id}`;
        const isExpanded = expandedVaults.has(key);
        const isActive = selectedVaultId === v.id && selectedVaultAccount === v.account && !selectedItemId;

        return (
          <li key={v.id} className="list-none relative before:absolute before:left-3 before:top-[17px] before:w-2 before:h-px before:bg-rule last:after:absolute last:after:left-3 last:after:top-[17px] last:after:bottom-0 last:after:w-[9px] last:after:bg-canvas">
            <div
              className={cn(
                "flex items-center gap-1.5 py-[7px] px-2.5 pl-4 text-[13px] font-medium text-body rounded-lg",
                "transition-all duration-200",
                isExpanded && "text-bright",
                isActive && "bg-accent/10 text-accent"
              )}
            >
              <button
                className="shrink-0 flex items-center justify-center w-[22px] h-[22px] min-w-[22px] rounded-md
                           glass-subtle text-dim cursor-pointer
                           transition-all duration-200 hover:bg-accent/10 hover:text-bright
                           [&>svg]:transition-transform [&>svg]:duration-200"
                onClick={(e) => { e.stopPropagation(); toggleVault(key); }}
              >
                <ChevronRight size={14} className={cn(isExpanded && "rotate-90")} />
              </button>
              <span
                className="flex-1 min-w-0 truncate cursor-pointer"
                onClick={() => {
                  useUIStore.getState().selectVault(v.account, v.id);
                  expandVault(key);
                  navigate({
                    to: "/accounts/$accountUrl/vaults/$vaultId",
                    params: { accountUrl: encodeURIComponent(v.account), vaultId: v.id },
                  });
                }}
              >
                {v.name}
              </span>
            </div>
            {isExpanded && (
              <ul className="list-none pl-8 pb-1 relative before:absolute before:left-6 before:top-0 before:bottom-1 before:w-px before:bg-rule">
                <VaultItemsList account={v.account} vaultId={v.id} />
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Sync the UI store (selection + expansion) from the current route params
 * so the sidebar always reflects the active URL — whether navigated via
 * click, deep link, search bar, or browser back/forward.
 */
function useSyncSidebarFromRoute(accounts: { url: string; account_uuid: string }[]) {
  const matches = useMatches();

  // Extract route params from the deepest matching route
  const deepest = matches[matches.length - 1];
  const params = (deepest?.params ?? {}) as {
    accountUrl?: string;
    vaultId?: string;
    itemId?: string;
  };

  const accountUrl = params.accountUrl ? decodeURIComponent(params.accountUrl) : null;
  const vaultId = params.vaultId ?? null;
  const itemId = params.itemId ?? null;

  useEffect(() => {
    const store = useUIStore.getState();

    // Update selection to match route
    if (itemId && vaultId && accountUrl) {
      if (
        store.selectedItemId !== itemId ||
        store.selectedItemVaultId !== vaultId ||
        store.selectedItemAccount !== accountUrl
      ) {
        store.selectItem(accountUrl, vaultId, itemId);
      }
    } else if (vaultId && accountUrl) {
      if (store.selectedVaultId !== vaultId || store.selectedVaultAccount !== accountUrl) {
        store.selectVault(accountUrl, vaultId);
      }
    } else if (accountUrl) {
      if (store.selectedAccountUrl !== accountUrl) {
        store.selectAccount(accountUrl);
      }
    }

    // Auto-expand the account and vault so the active item is visible
    if (accountUrl) {
      const acct = accounts.find((a) => a.url === accountUrl);
      if (acct) {
        store.expandAccount(acct.account_uuid);
      }
    }
    if (accountUrl && vaultId) {
      const vaultKey = `${accountUrl}::${vaultId}`;
      store.expandVault(vaultKey);
    }
  }, [accountUrl, vaultId, itemId, accounts]);
}

export function Sidebar() {
  const navigate = useNavigate();
  const { expandedAccounts, selectedAccountUrl, selectedVaultId, selectedItemId, toggleAccount } =
    useUIStore();
  const { data: allAccounts = [] } = useAccounts();

  useSyncSidebarFromRoute(allAccounts);

  return (
    <>
      {allAccounts.map((acct) => {
        const isAccountExpanded = expandedAccounts.has(acct.account_uuid);
        const isActive = selectedAccountUrl === acct.url && !selectedVaultId && !selectedItemId;

        return (
          <div key={acct.account_uuid} className="mb-2">
            <div
              className={cn(
                "flex items-center gap-1.5 text-[11px] uppercase tracking-widest font-semibold text-dim",
                "py-2.5 px-3 mx-2 mt-1 rounded-lg cursor-default select-none",
                "transition-all duration-200 hover:bg-accent/8 hover:text-body",
                isActive && "bg-accent/10 text-accent"
              )}
            >
              <button
                className="shrink-0 flex items-center justify-center w-[22px] h-[22px] min-w-[22px] rounded-md
                           glass-subtle text-dim cursor-pointer
                           transition-all duration-200 hover:bg-accent/10 hover:text-bright
                           [&>svg]:transition-transform [&>svg]:duration-200"
                onClick={(e) => { e.stopPropagation(); toggleAccount(acct.account_uuid); }}
              >
                <ChevronRight size={14} strokeWidth={2.5} className={cn(isAccountExpanded && "rotate-90")} />
              </button>
              <span
                className="flex-1 cursor-pointer"
                onClick={() => {
                  useUIStore.getState().selectAccount(acct.url);
                  navigate({
                    to: "/accounts/$accountUrl",
                    params: { accountUrl: encodeURIComponent(acct.url) },
                  });
                }}
              >
                {acct.url.replace(".1password.com", "")}
              </span>
            </div>
            {isAccountExpanded && <AccountVaults account={acct} />}
          </div>
        );
      })}
    </>
  );
}
