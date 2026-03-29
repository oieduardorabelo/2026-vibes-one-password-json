import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Unplug } from "lucide-react";
import {
  useAccounts,
  useForgetAccount,
  useDisconnectAll,
  useAvailableAccounts,
  useConnectAccount,
} from "../queries/accounts";
import type { Account } from "../schemas";

export function Settings() {
  const navigate = useNavigate();
  const { data: connectedAccounts = [] } = useAccounts();
  const {
    data: availableAccounts = [],
    error: availableAccountsError,
    isFetching: isFetchingAvailableAccounts,
    refetch: refetchAvailableAccounts,
  } = useAvailableAccounts();
  const connectAccount = useConnectAccount();
  const forgetAccount = useForgetAccount();
  const disconnectAll = useDisconnectAll();

  const [confirmForget, setConfirmForget] = useState<string | null>(null);
  const [connectError, setConnectError] = useState("");
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [confirmDisconnectAll, setConfirmDisconnectAll] = useState(false);
  const connectedAccountIds = new Set(connectedAccounts.map((a) => a.account_uuid));
  const pendingAccounts = availableAccounts.filter((a) => !connectedAccountIds.has(a.account_uuid));

  async function handleConnect(account: Account) {
    setConnectError("");
    setConnectingId(account.account_uuid);
    try {
      await connectAccount.mutateAsync(account);
    } catch (e) {
      setConnectError(String(e));
    } finally {
      setConnectingId(null);
    }
  }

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
        <p className="eyebrow">Settings</p>
        <h2 className="display-heading text-[42px] leading-[0.95] text-bright">Accounts & Connection</h2>
        <p className="text-sm text-body">
          Manage connected accounts, pending connections, and global disconnect actions.
        </p>
      </div>

      <div className="glass rounded-2xl p-5 md:p-6 mb-6">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h3 className="display-heading text-2xl text-bright">Connected Accounts</h3>
          <span className="text-[11px] text-dim bg-accent/8 px-2 py-0.5 rounded-full">{connectedAccounts.length}</span>
        </div>
        <p className="text-sm text-dim mb-4 leading-relaxed">
          Accounts currently connected in this app session.
        </p>

        {connectedAccounts.length > 0 ? (
          <div className="flex flex-col gap-2">
            {connectedAccounts.map((acct) => (
              <div
                key={acct.account_uuid}
                className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl
                           bg-panel border border-rule transition-all duration-200 hover:border-accent/45 hover:bg-panel-hover"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="text-sm font-medium text-bright capitalize">
                    {acct.url.replace(".1password.com", "")}
                  </div>
                  <div className="text-xs text-body">{acct.email}</div>
                  <div className="text-[11px] text-dim">{acct.url}</div>
                </div>
                <div className="flex-shrink-0">
                  {confirmForget === acct.account_uuid ? (
                    <div className="flex items-center gap-2">
                      <button
                        className="text-xs px-2.5 py-1.5 rounded-lg bg-danger/10 text-danger border border-danger/30 cursor-pointer
                                   hover:bg-danger/20 transition-all duration-200"
                        onClick={() => {
                          forgetAccount.mutate(acct.account_uuid, {
                            onSettled: () => setConfirmForget(null),
                          });
                        }}
                        disabled={forgetAccount.isPending}
                      >
                        {forgetAccount.isPending ? "Disconnecting\u2026" : "Confirm"}
                      </button>
                      <button
                        className="text-xs px-2.5 py-1.5 rounded-lg text-dim hover:text-body cursor-pointer transition-all duration-200"
                        onClick={() => setConfirmForget(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="flex items-center gap-1.5 text-xs text-dim hover:text-danger cursor-pointer transition-all duration-200"
                      onClick={() => setConfirmForget(acct.account_uuid)}
                      title="Disconnect account"
                    >
                      <Unplug size={13} />
                      Disconnect
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-dim px-4 py-3.5 glass-subtle rounded-xl">
            No connected accounts.
          </div>
        )}
      </div>

      <div className="glass rounded-2xl p-5 md:p-6 mb-6">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h3 className="display-heading text-2xl text-bright">Pending Connection</h3>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-dim bg-accent/8 px-2 py-0.5 rounded-full">{pendingAccounts.length}</span>
            <button
              className="text-xs px-2.5 py-1.5 rounded-lg border border-rule text-dim hover:text-bright hover:border-accent/50 cursor-pointer transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => refetchAvailableAccounts()}
              disabled={isFetchingAvailableAccounts}
            >
              {isFetchingAvailableAccounts ? "Refreshing\u2026" : "Refresh"}
            </button>
          </div>
        </div>
        <p className="text-sm text-dim mb-4 leading-relaxed">
          Accounts available in 1Password but not connected in this app yet.
        </p>

        {availableAccountsError && (
          <div className="mb-3 px-3.5 py-2.5 rounded-xl glass-subtle border border-danger/30 text-sm text-danger leading-relaxed">
            {String(availableAccountsError)}
          </div>
        )}
        {connectError && (
          <div className="mb-3 px-3.5 py-2.5 rounded-xl glass-subtle border border-danger/30 text-sm text-danger leading-relaxed">
            {connectError}
          </div>
        )}

        {pendingAccounts.length > 0 ? (
          <div className="flex flex-col gap-2">
            {pendingAccounts.map((acct) => {
              const isConnecting = connectingId === acct.account_uuid;
              return (
                <div
                  key={acct.account_uuid}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl
                             bg-panel border border-rule transition-all duration-200 hover:border-accent/45 hover:bg-panel-hover"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="text-sm font-medium text-bright capitalize">
                      {acct.url.replace(".1password.com", "")}
                    </div>
                    <div className="text-xs text-body">{acct.email}</div>
                    <div className="text-[11px] text-dim">{acct.url}</div>
                  </div>
                  <div className="flex-shrink-0">
                    <button
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-accent/12 text-accent border border-accent/30 cursor-pointer
                                 hover:bg-accent/18 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => handleConnect(acct)}
                      disabled={isConnecting || connectingId !== null}
                    >
                      {isConnecting ? "Connecting\u2026" : "Connect"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-sm text-dim px-4 py-3.5 glass-subtle rounded-xl">
            No pending accounts.
          </div>
        )}
      </div>

      <div className="rounded-2xl p-5 md:p-6 border border-danger/25 bg-danger/6">
        <h3 className="display-heading text-2xl text-danger mb-1.5">Danger Zone</h3>
        <p className="text-sm text-danger/70 mb-3.5 leading-relaxed">
          These actions affect all accounts and cannot be undone.
        </p>
        <div className="px-4 py-3.5 rounded-xl border border-danger/25 bg-panel">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <div className="text-sm font-medium text-danger">Disconnect all accounts</div>
              <div className="text-xs text-danger/70">
                Disconnects every account from the 1Password CLI on this device.
              </div>
            </div>
            <div className="flex-shrink-0">
              {confirmDisconnectAll ? (
                <div className="flex items-center gap-2">
                  <button
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-danger/15 text-danger border border-danger/35 cursor-pointer
                               hover:bg-danger/25 transition-all duration-200"
                    onClick={() => {
                      disconnectAll.mutate(undefined, {
                        onSettled: () => setConfirmDisconnectAll(false),
                      });
                    }}
                    disabled={disconnectAll.isPending}
                    >
                      {disconnectAll.isPending ? "Disconnecting\u2026" : "Confirm"}
                    </button>
                  <button
                    className="text-xs px-2.5 py-1.5 rounded-lg text-dim hover:text-body cursor-pointer transition-all duration-200"
                    onClick={() => setConfirmDisconnectAll(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  className="flex items-center gap-1.5 text-xs text-danger/80 hover:text-danger cursor-pointer transition-all duration-200"
                  onClick={() => setConfirmDisconnectAll(true)}
                >
                  <Unplug size={13} />
                  Disconnect all
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
