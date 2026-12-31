"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../lib/api-client";

type AuthFormProps = {
  mode: "signin" | "signup";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isSignup = mode === "signup";
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (isSubmitting) {
      return;
    }

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    if (isSignup && password !== form.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }

    const payload = isSignup
      ? {
          name: String(form.get("name") ?? "").trim(),
          email,
          password,
        }
      : { email, password };

    setIsSubmitting(true);
    try {
      const endpoint = isSignup ? "auth/signup" : "auth/login";
      await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      router.replace("/dashboard");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to complete sign-in. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h1>{isSignup ? "Create account" : "Sign in"}</h1>

      {isSignup && (
        <label>
          <span>Name</span>
          <input name="name" type="text" placeholder="Full name" autoComplete="name" required />
        </label>
      )}

      <label>
        <span>Email address</span>
        <input
          name="email"
          type="email"
          placeholder="Email address"
          autoComplete="username"
          required
        />
      </label>

      <label>
        <span>Password</span>
        <div className="password-wrap">
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={8}
            required
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </label>

      {isSignup && (
        <label>
          <span>Confirm password</span>
          <input
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            placeholder="Confirm password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
      )}

      {!isSignup && (
        <button type="button" className="forgot-link">
          Forgot password?
        </button>
      )}

      {error && (
        <p className="form-error" role="alert" aria-live="polite">
          {error}
        </p>
      )}

      <button className="submit-button" type="submit" disabled={isSubmitting}>
        <span>
          {isSubmitting
            ? "Please wait..."
            : isSignup
              ? "Create account"
              : "Sign in"}
        </span>
        <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}
