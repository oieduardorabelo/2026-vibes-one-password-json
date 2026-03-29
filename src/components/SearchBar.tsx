import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import Fuse from "fuse.js";
import type { Vault } from "../schemas";
import { useVaults } from "../queries/vaults";
import { useUIStore } from "../stores/ui";

export function SearchBar() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { selectedAccountUrl, selectedVaultAccount, selectedItemAccount } = useUIStore();
  const activeAccount = selectedAccountUrl ?? selectedVaultAccount ?? selectedItemAccount ?? undefined;
  const { data: vaults = [] } = useVaults(activeAccount);

  const showDropdown = open && query.trim().length > 0;

  const vaultFuse = useMemo(
    () => new Fuse(vaults, { keys: ["name"], threshold: 0.4 }),
    [vaults]
  );

  const results = useMemo((): Vault[] => {
    const q = query.trim();
    if (!q) return [];
    return vaultFuse.search(q, { limit: 10 }).map((r) => r.item);
  }, [query, vaultFuse]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  return (
    <div className="absolute left-1/2 -translate-x-1/2 w-full max-w-[400px]" ref={ref}>
      <input
        type="text"
        placeholder={activeAccount ? "Search vaults..." : "Select an account to search"}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => query.trim() && activeAccount && setOpen(true)}
        disabled={!activeAccount}
        className="w-full px-3.5 py-1.5 text-sm rounded-xl text-bright placeholder:text-dim
                   bg-panel border border-rule
                   focus:outline-none focus:ring-1 focus:ring-accent/30 focus:border-accent/30
                   disabled:opacity-60 disabled:cursor-not-allowed
                   transition-all duration-200"
      />
      {showDropdown && (
        <div className="absolute top-full mt-1.5 w-full glass-strong rounded-xl
                        shadow-[0_14px_26px_rgba(35,24,12,0.14)] z-50 overflow-hidden">
          {results.length > 0 ? (
            results.map((vault) => (
              <div
                key={vault.id}
                className="flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer
                           transition-all duration-200 hover:bg-accent/8"
                onClick={() => {
                  useUIStore.getState().selectVault(vault.account, vault.id);
                  useUIStore.getState().expandVault(`${vault.account}::${vault.id}`);
                  navigate({
                    to: "/accounts/$accountUrl/vaults/$vaultId",
                    params: { accountUrl: encodeURIComponent(vault.account), vaultId: vault.id },
                  });
                  setQuery("");
                  setOpen(false);
                }}
              >
                <span className="text-bright truncate">{vault.name}</span>
                <span className="text-[11px] text-accent/60 uppercase tracking-wide shrink-0 ml-2">Vault</span>
              </div>
            ))
          ) : (
            <div className="px-3.5 py-3 text-sm text-dim text-center">No results found.</div>
          )}
        </div>
      )}
    </div>
  );
}
