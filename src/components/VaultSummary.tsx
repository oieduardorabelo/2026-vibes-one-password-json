import { useMemo } from "react";
import { useParams, useNavigate } from "@tanstack/react-router";
import { Lock, ChevronRight } from "lucide-react";
import { useVaults } from "../queries/vaults";
import { useVaultItems } from "../queries/items";
import { formatCategory, sortCategories } from "../utils/categories";
import { useUIStore } from "../stores/ui";

export function VaultSummary() {
  const { accountUrl, vaultId } = useParams({ strict: false });
  const navigate = useNavigate();
  const decodedUrl = decodeURIComponent(accountUrl ?? "");

  const { data: vaults = [] } = useVaults(decodedUrl || undefined);
  const vault = vaults.find((v) => v.id === vaultId);
  const { data: items, isLoading } = useVaultItems(decodedUrl || undefined, vaultId || undefined);

  const categoryBreakdown = useMemo(() => {
    if (!items) return [];
    const counts: Record<string, number> = {};
    for (const item of items) {
      const cat = item.category || "OTHER";
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return sortCategories(Object.keys(counts)).map((cat) => ({ category: cat, count: counts[cat] }));
  }, [items]);

  return (
    <div className="flex-1 p-12 overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-3.5 mb-6">
        <div className="w-10 h-10 rounded-xl glass-subtle flex items-center justify-center glow-teal-sm">
          <Lock size={18} strokeWidth={1.5} className="text-accent" />
        </div>
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-bright">{vault?.name ?? "Vault"}</h3>
          <span className="text-xs text-dim">{decodedUrl}</span>
        </div>
      </div>

      {isLoading ? (
        <div className="content-loading"><span className="spinner" /> Loading items...</div>
      ) : items ? (
        <>
          {/* Stats */}
          <div className="flex gap-3 mb-6">
            <div className="px-4 py-3 glass rounded-xl min-w-[100px] glow-teal-sm">
              <span className="text-xl font-semibold text-bright">{items.length}</span>
              <span className="block text-[11px] uppercase tracking-widest text-accent/50 mt-0.5">Items</span>
            </div>
            <div className="px-4 py-3 glass rounded-xl min-w-[100px] glow-teal-sm">
              <span className="text-xl font-semibold text-bright">{categoryBreakdown.length}</span>
              <span className="block text-[11px] uppercase tracking-widest text-accent/50 mt-0.5">Categories</span>
            </div>
          </div>

          {/* Categories */}
          {categoryBreakdown.length > 0 && (
            <div className="mb-6">
              <h4 className="text-xs font-semibold uppercase tracking-widest text-dim mb-2">Categories</h4>
              <div className="flex flex-col gap-0.5 glass rounded-xl p-1">
                {categoryBreakdown.map(({ category, count }) => (
                  <div key={category} className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm">
                    <span className="text-body">{formatCategory(category)}</span>
                    <span className="text-xs text-accent/50 bg-accent/5 px-2 py-0.5 rounded-full">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Items */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-dim mb-2">Items</h4>
            <div className="flex flex-col gap-0.5 glass rounded-xl p-1">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg cursor-pointer
                             transition-all duration-200 hover:bg-white/5"
                  onClick={() => {
                    useUIStore.getState().selectItem(decodedUrl, vaultId!, item.id);
                    navigate({
                      to: "/accounts/$accountUrl/vaults/$vaultId/items/$itemId",
                      params: { accountUrl: accountUrl!, vaultId: vaultId!, itemId: item.id },
                    });
                  }}
                >
                  <span className="flex-1 text-sm text-bright truncate">{item.title}</span>
                  <span className="text-[11px] text-accent/40 bg-accent/5 px-2 py-0.5 rounded-full shrink-0">
                    {formatCategory(item.category || "OTHER")}
                  </span>
                  <ChevronRight size={14} className="opacity-30 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
