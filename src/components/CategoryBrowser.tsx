import { useState, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Search } from "lucide-react";
import { formatCategory, sortCategories } from "../utils/categories";
import { cn } from "../utils/cn";
import { useUIStore } from "../stores/ui";
import { useAllItems } from "../queries/browse";

export function CategoryBrowser() {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const { items: allItems, isLoading } = useAllItems();

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    for (const item of allItems) cats.add(item.category || "OTHER");
    return sortCategories([...cats]);
  }, [allItems]);

  const filteredItems = useMemo(() => {
    let filtered =
      selectedCategory === "ALL"
        ? allItems
        : allItems.filter((i) => (i.category || "OTHER") === selectedCategory);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          (i.category || "").toLowerCase().includes(q) ||
          i.vault.name.toLowerCase().includes(q)
      );
    }

    return [...filtered].sort((a, b) => a.title.localeCompare(b.title));
  }, [allItems, selectedCategory, searchQuery]);

  return (
    <div className="flex-1 p-8 md:p-12">
      <div className="flex flex-col items-start gap-2 mb-8">
        <button
          className="flex items-center gap-1 text-sm text-dim hover:text-bright transition-all duration-200 cursor-pointer"
          onClick={() => navigate({ to: "/" })}
        >
          <ChevronLeft size={14} />
          Back
        </button>
        <p className="eyebrow">Browse</p>
        <h2 className="display-heading text-[42px] leading-[0.95] text-bright">All Items</h2>
        <p className="text-sm text-body">
          Search and filter across every item in your connected accounts.
        </p>
      </div>

      <div className="glass rounded-2xl p-5 md:p-6 mb-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="display-heading text-2xl text-bright">Items</h3>
          <span className="text-[11px] text-dim bg-accent/8 px-2 py-0.5 rounded-full">
            {filteredItems.length}
          </span>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim pointer-events-none" />
          <input
            type="text"
            placeholder="Filter items by name, category, or vault..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 rounded-lg text-sm bg-panel border border-rule
                       text-bright placeholder:text-dim/60
                       focus:outline-none focus:border-accent/50
                       transition-all duration-200"
          />
        </div>

        {/* Category pills */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          <button
            className={cn(
              "px-3 py-1 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer",
              selectedCategory === "ALL"
                ? "bg-accent/20 text-accent border border-accent/30"
                : "glass-subtle text-body hover:bg-white/5"
            )}
            onClick={() => setSelectedCategory("ALL")}
          >
            All
          </button>
          {allCategories.map((cat) => (
            <button
              key={cat}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer",
                selectedCategory === cat
                  ? "bg-accent/20 text-accent border border-accent/30"
                  : "glass-subtle text-body hover:bg-white/5"
              )}
              onClick={() => setSelectedCategory(cat)}
            >
              {formatCategory(cat)}
            </button>
          ))}
        </div>

        {/* Items list */}
        {isLoading ? (
          <div className="flex items-center gap-2.5 text-sm text-dim px-4 py-3.5 glass-subtle rounded-xl">
            <span className="spinner spinner-sm" />
            Loading items across all vaults...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-sm text-dim px-4 py-3.5 glass-subtle rounded-xl">
            {searchQuery.trim() || selectedCategory !== "ALL"
              ? "No items match your filters."
              : "No items found. Connect an account and browse a vault first."}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl cursor-pointer
                           transition-all duration-200 hover:bg-panel-hover"
                onClick={() => {
                  useUIStore.getState().selectItem(item.account, item.vault.id, item.id);
                  navigate({
                    to: "/accounts/$accountUrl/vaults/$vaultId/items/$itemId",
                    params: {
                      accountUrl: encodeURIComponent(item.account),
                      vaultId: item.vault.id,
                      itemId: item.id,
                    },
                  });
                }}
              >
                <span className="text-sm font-medium text-bright">{item.title}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-dim bg-accent/8 px-2 py-0.5 rounded-full">
                    {item.vault.name}
                  </span>
                  <span className="text-[11px] text-dim bg-accent/8 px-2 py-0.5 rounded-full">
                    {formatCategory(item.category || "OTHER")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
