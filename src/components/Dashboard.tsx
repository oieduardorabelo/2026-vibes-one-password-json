import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { List, ChevronRight, Users, Plus } from "lucide-react";
import { useAccounts, useAvailableAccounts } from "../queries/accounts";
import type { Account, Vault } from "../schemas";
import { useUIStore } from "../stores/ui";

export function Dashboard() {
  const navigate = useNavigate();
  const { data: allAccounts = [] } = useAccounts();
  const { data: availableAccounts = [] } = useAvailableAccounts();
  const connectedAccounts = allAccounts;
  const connectedIds = new Set(connectedAccounts.map((a) => a.account_uuid));
  const pendingAccounts = availableAccounts.filter((a) => !connectedIds.has(a.account_uuid));
  const pendingCount = pendingAccounts.length;

  return (
    <div className="flex-1 p-8 md:p-12">
      <div className="glass-strong rounded-3xl p-7 md:p-10 mb-6">
        <p className="eyebrow mb-3">Dashboard</p>
        <h2 className="display-heading text-[38px] md:text-[54px] leading-[0.95] max-w-3xl">
          Secure account workspace, designed for fast first actions.
        </h2>
        <p className="mt-4 text-body text-sm md:text-base leading-relaxed max-w-2xl">
          Connected: {connectedAccounts.length}. Pending: {pendingCount}. Start with browse, then connect additional accounts in settings.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            className="px-4 py-2.5 rounded-lg text-sm font-medium bg-bright text-canvas cursor-pointer hover:opacity-90 transition-all duration-200"
            onClick={() => navigate({ to: "/browse" })}
          >
            Browse All Items
          </button>
          <button
            className="px-4 py-2.5 rounded-lg text-sm font-medium border border-rule bg-panel text-body cursor-pointer
                       hover:border-accent/50 hover:text-bright transition-all duration-200"
            onClick={() => navigate({ to: "/settings" })}
          >
            {pendingCount > 0 ? `Connect ${pendingCount} Pending` : "Open Settings"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
        {[
          { value: connectedAccounts.length, label: connectedAccounts.length === 1 ? "Connected Account" : "Connected Accounts" },
          { value: pendingCount, label: pendingCount === 1 ? "Pending Account" : "Pending Accounts" },
          { value: "Live", label: "Session Status" },
        ].map((stat) => (
          <div key={stat.label} className="px-5 py-4 glass rounded-xl min-w-[120px]">
            <div className="display-heading text-3xl text-bright">{stat.value}</div>
            <div className="text-[11px] uppercase tracking-[0.12em] text-dim mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="glass rounded-2xl p-5 md:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="display-heading text-2xl">Connected Accounts</h3>
          <button
            className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-rule text-dim hover:text-bright hover:border-accent/50 cursor-pointer transition-all duration-200"
            onClick={() => navigate({ to: "/settings" })}
          >
            <Plus size={12} />
            Manage
          </button>
        </div>

        {connectedAccounts.length > 0 ? (
          <div className="flex flex-col gap-2">
            {connectedAccounts.map((acct) => (
              <AccountCard key={acct.account_uuid} account={acct} />
            ))}
          </div>
        ) : (
          <div className="px-4 py-4 rounded-xl glass-subtle text-sm text-dim">
            No connected accounts. Use Settings to connect.
          </div>
        )}

        {pendingCount > 0 && (
          <button
            className="mt-4 w-full flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer
                       glass-subtle text-body text-sm leading-relaxed
                       transition-all duration-200 hover:bg-accent/8
                       [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-accent"
            onClick={() => navigate({ to: "/settings" })}
          >
            <Users size={16} />
            <span>{pendingCount} more {pendingCount === 1 ? "account is" : "accounts are"} ready to connect.</span>
            <ChevronRight size={14} className="ml-auto shrink-0 opacity-50" />
          </button>
        )}
      </div>

      <div
        className="mt-4 flex items-center gap-3 px-5 py-4 rounded-xl cursor-pointer
                   glass text-body
                   transition-all duration-200 hover:bg-accent/8
                   [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-accent/70"
        onClick={() => navigate({ to: "/browse" })}
      >
        <List size={18} />
        <div>
          <div className="text-sm font-medium text-bright">Browse All Items</div>
          <div className="text-xs text-dim mt-0.5">Filter by category across connected vaults</div>
        </div>
        <ChevronRight size={14} className="ml-auto opacity-50" />
      </div>
    </div>
  );
}

function AccountCard({ account }: { account: Account }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const vaults = queryClient.getQueryData<Vault[]>(["vaults", account.url]) ?? [];

  return (
    <div
      className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl cursor-pointer
                 bg-panel border border-rule transition-all duration-200 hover:border-accent/45 hover:bg-panel-hover"
      onClick={() => {
        useUIStore.getState().selectAccount(account.url);
        useUIStore.getState().expandAccount(account.account_uuid);
        navigate({
          to: "/accounts/$accountUrl",
          params: { accountUrl: encodeURIComponent(account.url) },
        });
      }}
    >
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="text-sm font-medium text-bright capitalize">{account.url.replace(".1password.com", "")}</span>
        <span className="text-xs text-dim">{account.email}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xs text-dim">{vaults.length > 0 ? `${vaults.length} vaults` : "Open to load vaults"}</span>
        <ChevronRight size={14} className="opacity-55" />
      </div>
    </div>
  );
}
