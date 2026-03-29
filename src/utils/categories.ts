/**
 * Full map of 1Password category slugs to display labels.
 * Keys are the raw values returned by `op` CLI.
 */
const CATEGORY_MAP: Record<string, string> = {
  LOGIN: "Logins",
  SECURE_NOTE: "Secure Notes",
  CREDIT_CARD: "Credit Cards",
  IDENTITY: "Identities",
  PASSWORD: "Passwords",
  DOCUMENT: "Documents",
  API_CREDENTIAL: "API Credentials",
  BANK_ACCOUNT: "Bank Accounts",
  REWARD_PROGRAM: "Rewards",
  SOFTWARE_LICENSE: "Software Licenses",
  DATABASE: "Databases",
  DRIVER_LICENSE: "Driver Licenses",
  EMAIL_ACCOUNT: "Email Accounts",
  MEDICAL_RECORD: "Medical Records",
  MEMBERSHIP: "Memberships",
  OUTDOOR_LICENSE: "Outdoor Licenses",
  PASSPORT: "Passports",
  SOCIAL_SECURITY_NUMBER: "Social Security Numbers",
  SSH_KEY: "SSH Keys",
  SERVER: "Servers",
  WIRELESS_ROUTER: "Wireless Routers",
  CRYPTO_WALLET: "Crypto Wallets",
};

/**
 * Convert a raw 1Password category slug (e.g. "API_CREDENTIAL") to a
 * human-readable label (e.g. "API Credentials").
 * Falls back to title-casing the slug if unknown.
 */
export function formatCategory(raw: string): string {
  if (CATEGORY_MAP[raw]) return CATEGORY_MAP[raw];
  return raw
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Convert a display label or raw slug into a URL-safe slug
 * (e.g. "API Credentials" → "api-credentials", "SECURE_NOTE" → "secure-note").
 */
export function slugifyCategory(raw: string): string {
  return raw
    .replace(/_/g, "-")
    .toLowerCase();
}

/**
 * Sort categories alphabetically by their display label.
 */
export function sortCategories(categories: string[]): string[] {
  return [...categories].sort((a, b) =>
    formatCategory(a).localeCompare(formatCategory(b))
  );
}
