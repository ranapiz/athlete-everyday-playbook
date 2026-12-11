import type { AuthError, Session, User } from "@supabase/supabase-js";

type MaybeAuthError = Pick<AuthError, "message"> & { code?: string | undefined; status?: number | undefined };

/** Turns sign-in/sign-up failures into messages a person can act on. */
export function friendlyAuthError(err: unknown, mode: "signin" | "signup" | "forgot"): string {
  if (err instanceof TypeError || (err instanceof Error && /failed to fetch|network/i.test(err.message))) {
    return "Can't reach the server. Check your connection and try again.";
  }
  const e = (err ?? {}) as Partial<MaybeAuthError>;
  const code = e.code ?? "";
  const msg = e.message ?? "";
  if (e.status === 429 || code.includes("rate_limit") || /rate limit|too many/i.test(msg)) {
    return "Too many attempts. Wait a few minutes, then try again.";
  }
  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg)) {
    return "Email or password is incorrect. If you first joined with Google or Lovable, use that button — or tap “Forgot password?” to set a password.";
  }
  if (code === "email_not_confirmed" || /email not confirmed/i.test(msg)) {
    return "Confirm your email first — open the link we sent you, then sign in.";
  }
  if (code === "user_already_exists" || /already registered|already exists/i.test(msg)) {
    return "An account with this email already exists. Sign in instead, or reset your password.";
  }
  if (code === "weak_password" || /password/i.test(msg) && /weak|short|least|pwned|leaked|character/i.test(msg)) {
    return msg || "Choose a stronger password (at least 8 characters).";
  }
  if (code === "signup_disabled") return "New sign-ups are currently closed.";
  if (code === "email_address_invalid" || /email address .*(invalid|not allowed)/i.test(msg)) {
    return msg || "Enter a real email address you can receive mail at.";
  }
  if (msg) return msg;
  return mode === "forgot" ? "Couldn't send the reset email. Try again." : "Something went wrong. Try again.";
}

export type SignUpOutcome = "signed_in" | "check_email" | "already_exists";

/**
 * With email confirmation on, an existing email returns a user with no identities
 * (to prevent account enumeration) and no email is sent — never show that as success.
 */
export function signUpOutcome(data: { user: User | null; session: Session | null }): SignUpOutcome {
  if (data.session) return "signed_in";
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return "already_exists";
  return "check_email";
}
