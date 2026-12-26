// The token from a password-reset e-mail (/login#reset-token=…). Kept outside React so it survives
// the remount that happens when an existing session finishes loading.
let token: string | null = null;

export function pendingResetToken(): string | null {
  const match = /#reset-token=([^&]+)/.exec(window.location.hash);
  if (match) token = decodeURIComponent(match[1]);
  return token;
}

export function clearResetToken(): void {
  token = null;
}
