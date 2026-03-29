import { useParams, useNavigate } from "@tanstack/react-router";
import { User, Lock, ChevronRight } from "lucide-react";
import { useAccounts } from "../queries/accounts";
import { useVaults } from "../queries/vaults";
import { useUIStore } from "../stores/ui";

export function AccountSummary() {
  const { accountUrl } = useParams({ strict: false });
  const navigate = useNavigate();
  const decodedUrl = decodeURIComponent(accountUrl ?? "");

  const { data: allAccounts = [] } = useAccounts();
  const account = allAccounts.find((a) => a.url === decodedUrl);
  const { data: vaults = [] } = useVaults(decodedUrl || undefined);

  if (!account) {
    return <div className="content-loading">Account not found</div>;
  }

  return (
    <div className="flex-1 p-12 overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-3.5 mb-6">
        <div className="w-10 h-10 rounded-xl glass-subtle flex items-center justify-center glow-teal-sm">
          <User size={18} strokeWidth={1.5} className="text-accent" />
        </div>
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-bright capitalize">
            {account.url.replace(".1password.com", "")}
          </h3>
          <span className="text-xs text-dim">{account.email}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="flex gap-3 mb-6">
        <div className="px-4 py-3 glass rounded-xl min-w-[100px] glow-teal-sm">
          <span className="text-xl font-semibold text-bright">{vaults.length}</span>
          <span className="block text-[11px] uppercase tracking-widest text-accent/50 mt-0.5">Vaults</span>
        </div>
      </div>

      {/* Vaults list */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-widest text-dim mb-2">Vaults</h4>
        <div className="flex flex-col gap-0.5 glass rounded-xl p-1">
          {vaults.map((v) => (
            <div
              key={v.id}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg cursor-pointer
                         transition-all duration-200 hover:bg-white/5"
              onClick={() => {
                useUIStore.getState().selectVault(v.account, v.id);
                useUIStore.getState().expandVault(`${v.account}::${v.id}`);
                navigate({
                  to: "/accounts/$accountUrl/vaults/$vaultId",
                  params: { accountUrl: encodeURIComponent(v.account), vaultId: v.id },
                });
              }}
            >
              <Lock size={14} className="text-accent/40 shrink-0" />
              <span className="flex-1 text-sm text-bright truncate">{v.name}</span>
              <ChevronRight size={14} className="opacity-30 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
