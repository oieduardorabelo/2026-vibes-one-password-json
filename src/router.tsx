import {
  createRouter,
  createRootRoute,
  createRoute,
} from "@tanstack/react-router";
import { AppLayout } from "./components/AppLayout";
import { Dashboard } from "./components/Dashboard";
import { AccountSummary } from "./components/AccountSummary";
import { VaultSummary } from "./components/VaultSummary";
import { ItemView } from "./components/ItemView";
import { CategoryBrowser } from "./components/CategoryBrowser";
import { Settings } from "./components/Settings";

// Root layout — header + sidebar + outlet
const rootRoute = createRootRoute({
  component: AppLayout,
});

// Dashboard (home)
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Dashboard,
});

// Account summary
const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/accounts/$accountUrl",
  component: AccountSummary,
});

// Vault summary
const vaultRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/accounts/$accountUrl/vaults/$vaultId",
  component: VaultSummary,
});

// Item view
const itemRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/accounts/$accountUrl/vaults/$vaultId/items/$itemId",
  component: ItemView,
});

// Browse all items
const browseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/browse",
  component: CategoryBrowser,
});

// Settings
const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  component: Settings,
});

const routeTree = rootRoute.addChildren([
  dashboardRoute,
  accountRoute,
  vaultRoute,
  itemRoute,
  browseRoute,
  settingsRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
});

// Register router for type safety
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
