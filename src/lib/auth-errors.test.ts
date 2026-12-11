import { describe, expect, it } from "vitest";
import type { Session, User } from "@supabase/supabase-js";
import { friendlyAuthError, signUpOutcome } from "./auth-errors";

const user = (identities: unknown[]) => ({ id: "u", identities }) as unknown as User;

describe("signUpOutcome", () => {
  it("navigates when a session is returned (confirmation off)", () => {
    expect(signUpOutcome({ user: user([{}]), session: {} as Session })).toBe("signed_in");
  });
  it("asks to check email when confirmation is required", () => {
    expect(signUpOutcome({ user: user([{}]), session: null })).toBe("check_email");
  });
  it("does not show success for an already registered email", () => {
    expect(signUpOutcome({ user: user([]), session: null })).toBe("already_exists");
  });
});

describe("friendlyAuthError", () => {
  it("explains invalid credentials and points to social sign-in/reset", () => {
    expect(friendlyAuthError({ code: "invalid_credentials", message: "Invalid login credentials" }, "signin")).toMatch(/Forgot password/);
  });
  it("explains rate limits", () => {
    expect(friendlyAuthError({ status: 429, message: "x" }, "signup")).toMatch(/Too many attempts/);
  });
  it("explains network failures", () => {
    expect(friendlyAuthError(new TypeError("Failed to fetch"), "signin")).toMatch(/connection/);
  });
  it("explains duplicate accounts", () => {
    expect(friendlyAuthError({ code: "user_already_exists", message: "User already registered" }, "signup")).toMatch(/already exists/);
  });
  it("keeps the server's weak-password detail", () => {
    expect(friendlyAuthError({ code: "weak_password", message: "Password should be at least 8 characters." }, "signup")).toBe("Password should be at least 8 characters.");
  });
  it("explains unconfirmed email", () => {
    expect(friendlyAuthError({ code: "email_not_confirmed", message: "Email not confirmed" }, "signin")).toMatch(/Confirm your email/);
  });
});
