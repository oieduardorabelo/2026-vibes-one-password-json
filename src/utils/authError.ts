export function isAuthError(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return (
    msg.includes("forbidden") ||
    msg.includes("unauthorized") ||
    msg.includes("not authenticated") ||
    msg.includes("deleted") ||
    msg.includes("revoked") ||
    msg.includes("expired") ||
    msg.includes("failed to auth") ||
    msg.includes("not signed in") ||
    msg.includes("sign-in required") ||
    msg.includes("could not connect") ||
    msg.includes("connecting to desktop app") ||
    msg.includes("authorization prompt dismissed")
  );
}

export type ConnectionErrorKind =
  | "cli_not_found"
  | "app_not_running"
  | "integration_disabled"
  | "auth_dismissed"
  | "auth_timeout"
  | "not_signed_in"
  | "unknown";

export interface ConnectionError {
  kind: ConnectionErrorKind;
  title: string;
  message: string;
  hint: string;
}

export function classifyConnectionError(err: unknown): ConnectionError {
  const raw = String(err).toLowerCase();

  if (raw.includes("not found") && (raw.includes("op") || raw.includes("cli"))) {
    return {
      kind: "cli_not_found",
      title: "1Password CLI not installed",
      message: "The 1Password CLI (op) could not be found on this system.",
      hint: "Install it with: brew install 1password-cli",
    };
  }

  if (
    raw.includes("connecting to desktop app") ||
    raw.includes("connect to the 1password") ||
    raw.includes("could not connect")
  ) {
    return {
      kind: "app_not_running",
      title: "1Password is not running",
      message: "Cannot reach the 1Password desktop app. It must be open and unlocked.",
      hint: "Open 1Password, unlock your vault, then try again.",
    };
  }

  if (raw.includes("cli integration") || raw.includes("biometric unlock")) {
    return {
      kind: "integration_disabled",
      title: "CLI integration is disabled",
      message: "The 1Password desktop app needs CLI integration enabled.",
      hint: "Open 1Password \u2192 Settings \u2192 Developer \u2192 enable \"Integrate with 1Password CLI\".",
    };
  }

  if (raw.includes("authorization prompt dismissed") || raw.includes("denied")) {
    return {
      kind: "auth_dismissed",
      title: "Authorization was dismissed",
      message: "The 1Password approval prompt was dismissed or denied.",
      hint: "Click the account again and approve the prompt in 1Password when it appears.",
    };
  }

  if (raw.includes("timed out")) {
    return {
      kind: "auth_timeout",
      title: "Authorization timed out",
      message: "The approval prompt was not completed in time.",
      hint: "Make sure 1Password is open and unlocked, then try again. Approve the prompt as soon as it appears.",
    };
  }

  if (
    raw.includes("not signed in") ||
    raw.includes("not currently signed in") ||
    raw.includes("sign-in required")
  ) {
    return {
      kind: "not_signed_in",
      title: "Not signed in",
      message: "This account is not signed in to 1Password.",
      hint: "Open 1Password and sign in to this account, then try again.",
    };
  }

  return {
    kind: "unknown",
    title: "Connection failed",
    message: String(err),
    hint: "Make sure 1Password is open and unlocked, then try again.",
  };
}
