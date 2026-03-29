import { useState, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Layers, ChevronRight, AlertTriangle, Info } from "lucide-react";
import type { Account } from "../types";
import { useAvailableAccounts, useConnectAccount } from "../queries/accounts";
import { useUIStore } from "../stores/ui";
import { classifyConnectionError, type ConnectionError } from "../utils/authError";

const AUTH_LOG_PREFIX = "[auth-flow]";

export function ConnectionScreen() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [didContinue, setDidContinue] = useState(false);
  const [authError, setAuthError] = useState<ConnectionError | null>(null);
  const [lastAttemptedAccount, setLastAttemptedAccount] = useState<Account | null>(null);
  const [authenticatingId, setAuthenticatingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const connectAccount = useConnectAccount();
  const {
    data: availableAccounts = [],
    error: availableAccountsError,
    isFetching: isDiscoveringAccounts,
    refetch: refetchAvailableAccounts,
  } = useAvailableAccounts(false);

  useGSAP(() => {
    const tl = gsap.timeline();
    tl.from(".first-hero", {
      opacity: 0,
      duration: 0.8,
      y: 20,
      ease: "power2.out",
    });
    tl.from(".first-panel", {
      opacity: 0,
      y: 24,
      duration: 0.6,
      stagger: 0.12,
      ease: "power2.out",
    }, "-=0.4");
  }, { scope: containerRef });

  const discoverAccounts = useCallback(async () => {
    console.info(`${AUTH_LOG_PREFIX} discover:start`);
    setDidContinue(true);
    setAuthError(null);
    setLastAttemptedAccount(null);
    const result = await refetchAvailableAccounts();
    if (result.data && result.data.length > 0) {
      console.info(`${AUTH_LOG_PREFIX} discover:ok count=${result.data.length}`);
      requestAnimationFrame(() => {
        gsap.from(".account-item", {
          opacity: 0,
          x: -16,
          duration: 0.35,
          stagger: 0.08,
          ease: "power2.out",
          clearProps: "opacity,x",
        });
      });
    } else {
      console.warn(`${AUTH_LOG_PREFIX} discover:empty_or_error`, result.error);
      shakeCard();
    }
  }, [refetchAvailableAccounts]);

  const selectAccount = useCallback(async (account: Account) => {
    console.info(`${AUTH_LOG_PREFIX} connect:start account=${account.url}`);
    setAuthenticatingId(account.account_uuid);
    setAuthError(null);
    setLastAttemptedAccount(account);
    try {
      await connectAccount.mutateAsync(account);
      console.info(`${AUTH_LOG_PREFIX} connect:auth_ok account=${account.url}`);

      // Onboarding allows one connected account.
      queryClient.setQueryData(["accounts"], [account]);
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] !== "accounts" && q.queryKey[0] !== "availableAccounts",
      });
      useUIStore.getState().selectAccount(account.url);
      useUIStore.getState().expandAccount(account.account_uuid);
      setAuthenticatingId(null);
      navigate({ to: "/" });
    } catch (e) {
      console.error(`${AUTH_LOG_PREFIX} connect:error account=${account.url}`, e);
      setAuthError(classifyConnectionError(e));
      shakeCard();
      setAuthenticatingId(null);
    }
  }, [connectAccount, navigate, queryClient]);

  function shakeCard() {
    gsap.to(".first-panel", {
      keyframes: [
        { x: -8, duration: 0.06 },
        { x: 8, duration: 0.06 },
        { x: -6, duration: 0.06 },
        { x: 6, duration: 0.06 },
        { x: -3, duration: 0.06 },
        { x: 0, duration: 0.06 },
      ],
      ease: "power2.out",
    });
  }

  return (
    <div className="connection-backdrop h-screen w-full overflow-y-auto overflow-x-hidden" ref={containerRef}>
      <div className="mx-auto min-h-full max-w-6xl px-6 py-10 md:py-14">
        <div className="first-hero mb-10">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-lg glass-subtle flex items-center justify-center">
              <Layers size={18} className="text-accent" />
            </div>
            <p className="eyebrow">First-Time Setup</p>
          </div>

          <h1 className="display-heading text-[42px] md:text-[66px] leading-[0.95] max-w-4xl">
            Connect your first 1Password account.
          </h1>
          <p className="mt-4 text-base text-body leading-relaxed max-w-3xl">
            Enable desktop integration, discover available accounts, then choose one to connect.
            You can connect more accounts later in Settings.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="first-panel glass-strong rounded-2xl p-6 md:p-7">
            <p className="eyebrow mb-3">Connection</p>
            <h2 className="display-heading text-3xl leading-tight mb-5">Authorize with 1Password CLI</h2>

            <div className="space-y-3 mb-6">
              {[
                { num: "1", title: "Open 1Password", desc: "Launch the desktop app and unlock your vault." },
                { num: "2", title: "Enable CLI integration", desc: "1Password settings \u2192 Developer \u2192 Integrate with 1Password CLI." },
                { num: "3", title: "Continue", desc: "Discover all accounts available to connect." },
              ].map((s) => (
                <div key={s.num} className="step-item flex items-start gap-3.5">
                  <div className="w-7 h-7 rounded-md bg-accent/10 text-accent flex items-center justify-center shrink-0 mt-0.5">
                    <span className="text-xs font-semibold">{s.num}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-bright">{s.title}</div>
                    <div className="text-xs text-dim leading-relaxed">{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <button
              className="connect-btn w-full px-4 py-3 rounded-lg font-medium text-sm
                         bg-[#2b2217] text-[#f8f2e8] border border-[#2b2217]
                         transition-all duration-200 cursor-pointer
                         hover:bg-[#1f180f]
                         disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ opacity: 1, visibility: "visible" }}
              onClick={discoverAccounts}
              disabled={isDiscoveringAccounts || authenticatingId !== null}
            >
              {isDiscoveringAccounts ? (
                <span className="flex items-center justify-center gap-2.5">
                  <span className="spinner spinner-sm" />
                  Discovering accounts...
                </span>
              ) : (
                "Continue"
              )}
            </button>

            <p className="mt-3 text-xs text-dim leading-relaxed">
              Continue only discovers accounts. Authentication happens on Connect.
            </p>
          </section>

          <section className="first-panel glass rounded-2xl p-6 md:p-7">
            <p className="eyebrow mb-3">Available / Pending</p>
            <h2 className="display-heading text-3xl leading-tight mb-5">Choose one account</h2>

            {!didContinue ? (
              <div className="px-3.5 py-3 rounded-xl glass-subtle text-sm text-dim mb-3">
                Click Continue to load available accounts.
              </div>
            ) : availableAccountsError ? (
              <ConnectionErrorCard
                error={classifyConnectionError(availableAccountsError)}
                onRetry={discoverAccounts}
                retryLabel="Retry discovery"
                retryDisabled={isDiscoveringAccounts || authenticatingId !== null}
              />
            ) : availableAccounts.length > 0 ? (
              <div className="space-y-2 mb-3">
                {availableAccounts.map((acct) => {
                  const isAuthenticating = authenticatingId === acct.account_uuid;
                  return (
                    <button
                      key={acct.account_uuid}
                      className="account-item w-full flex items-center gap-3 px-4 py-3 rounded-lg
                                 bg-panel border border-rule text-left cursor-pointer
                                 transition-all duration-200 hover:border-accent/50 hover:bg-panel-hover
                                 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => selectAccount(acct)}
                      disabled={authenticatingId !== null}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-bright capitalize">
                          {acct.url.replace(".1password.com", "")}
                        </div>
                        <div className="text-xs text-dim truncate">{acct.email}</div>
                      </div>
                      {isAuthenticating ? (
                        <span className="spinner spinner-sm shrink-0" />
                      ) : (
                        <ChevronRight size={14} className="text-dim shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mb-3 space-y-3">
                <div className="px-3.5 py-3 rounded-xl glass-subtle border border-warning/20 text-sm leading-relaxed">
                  <div className="flex items-start gap-2.5">
                    <Info size={15} className="text-warning shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-bright mb-1">No accounts discovered</p>
                      <p className="text-dim">Make sure 1Password is open and unlocked, then check:</p>
                      <ul className="mt-1.5 text-dim space-y-0.5 list-disc list-inside">
                        <li>Settings → Developer → "Integrate with 1Password CLI" is enabled</li>
                        <li>At least one account is signed in</li>
                      </ul>
                    </div>
                  </div>
                </div>
                <button
                  className="w-full px-4 py-2.5 rounded-lg font-medium text-sm
                             bg-accent/12 text-accent border border-accent/30
                             transition-all duration-200 cursor-pointer hover:bg-accent/18
                             disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={discoverAccounts}
                  disabled={isDiscoveringAccounts || authenticatingId !== null}
                >
                  Retry discovery
                </button>
              </div>
            )}

            {authenticatingId && !authError && (
              <div className="mb-3 px-3.5 py-3 rounded-xl glass-subtle border border-accent/20 text-sm leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <span className="spinner spinner-sm shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-bright mb-0.5">Waiting for 1Password approval</p>
                    <p className="text-dim">A prompt should appear in the 1Password app. Approve it to continue.</p>
                  </div>
                </div>
              </div>
            )}

            {authError && (
              <ConnectionErrorCard
                error={authError}
                onRetry={lastAttemptedAccount ? () => selectAccount(lastAttemptedAccount) : undefined}
                retryLabel="Retry authentication"
                retryDisabled={authenticatingId !== null}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function ConnectionErrorCard({
  error,
  onRetry,
  retryLabel = "Retry",
  retryDisabled = false,
}: {
  error: ConnectionError;
  onRetry?: () => void;
  retryLabel?: string;
  retryDisabled?: boolean;
}) {
  return (
    <div className="mb-3 space-y-3">
      <div className="px-3.5 py-3 rounded-xl glass-subtle border border-danger/30 text-sm leading-relaxed">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={15} className="text-danger shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-bright mb-0.5">{error.title}</p>
            <p className="text-dim">{error.message}</p>
            <p className="mt-1.5 text-xs text-dim/80">{error.hint}</p>
          </div>
        </div>
      </div>
      {onRetry && (
        <button
          className="w-full px-4 py-2.5 rounded-lg font-medium text-sm
                     bg-accent/12 text-accent border border-accent/30
                     transition-all duration-200 cursor-pointer hover:bg-accent/18
                     disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={onRetry}
          disabled={retryDisabled}
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
