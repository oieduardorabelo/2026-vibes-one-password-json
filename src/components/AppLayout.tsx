import { useRef } from "react";
import { Outlet, useMatches, useNavigate } from "@tanstack/react-router";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Layers } from "lucide-react";
import { SearchBar } from "./SearchBar";
import { HeaderMenu } from "./HeaderMenu";
import { Sidebar } from "./Sidebar";
import { ErrorBoundary } from "./ErrorBoundary";
import { ConnectionScreen } from "./ConnectionScreen";
import { useAccounts } from "../queries/accounts";

export function AppLayout() {
  const navigate = useNavigate();
  const matches = useMatches();
  const shellRef = useRef<HTMLDivElement>(null);
  const { data: accounts, isLoading } = useAccounts();

  const isVaultView = matches.some(
    (m) =>
      m.routeId === "/accounts/$accountUrl" ||
      m.routeId === "/accounts/$accountUrl/vaults/$vaultId" ||
      m.routeId === "/accounts/$accountUrl/vaults/$vaultId/items/$itemId"
  );

  useGSAP(
    () => {
      if (!shellRef.current) return;
      const header = shellRef.current.querySelector(".app-header");
      const body = shellRef.current.querySelector(".app-body");
      if (!header && !body) return;

      const tl = gsap.timeline();
      if (header) {
        tl.from(header, { opacity: 0, y: -20, duration: 0.5, ease: "power3.out" });
      }
      if (body) {
        tl.from(body, { opacity: 0, duration: 0.4, ease: "power2.out" }, header ? "-=0.2" : 0);
      }
    },
    { dependencies: [] }
  );

  // Show connection screen when no accounts are available
  if (!isLoading && accounts && accounts.length === 0) {
    return <ConnectionScreen />;
  }

  return (
    <div className="flex flex-col h-screen relative" ref={shellRef}>

      {/* Header */}
      <header className="app-header flex items-center gap-3 px-5 h-14 shrink-0 relative z-20 border-b border-rule bg-panel/90 backdrop-blur-sm">
        <div
          className="flex items-center gap-2.5 text-bright text-sm font-semibold whitespace-nowrap
                     tracking-tight cursor-pointer rounded-lg px-2.5 py-1.5 -mx-2 -my-1
                     transition-all duration-200 hover:bg-accent/8
                     [&>svg]:text-accent"
          onClick={() => navigate({ to: "/" })}
          role="button"
        >
          <Layers size={18} />
          <span className="display-heading text-[20px] leading-none">1Password JSON</span>
        </div>

        <ErrorBoundary name="Search">
          <SearchBar />
        </ErrorBoundary>

        <HeaderMenu onOpenSettings={() => navigate({ to: "/settings" })} />
      </header>

      {/* Body */}
      <div className="app-body flex flex-1 overflow-hidden relative z-10">
        {isVaultView ? (
          <>
            <aside className="w-60 shrink-0 overflow-y-auto border-r border-rule bg-panel/70">
              <Sidebar />
            </aside>
            <main className="flex-1 flex flex-col overflow-y-auto min-h-0 bg-canvas">
              <Outlet />
            </main>
          </>
        ) : (
          <main className="flex-1 flex flex-col overflow-y-auto min-h-0 p-0 bg-canvas">
            <Outlet />
          </main>
        )}
      </div>
    </div>
  );
}
