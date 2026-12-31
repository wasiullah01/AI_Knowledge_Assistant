"use client";

import Link from "next/link";
import type { PointerEvent } from "react";
import { AuthForm } from "./auth-form";
import { AuthVisual } from "./auth-visual";

type AuthShellProps = {
  mode: "signin" | "signup";
};

export function AuthShell({ mode }: AuthShellProps) {
  const isSignup = mode === "signup";

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;

    event.currentTarget.style.setProperty("--mouse-x", `${x * 100}%`);
    event.currentTarget.style.setProperty("--mouse-y", `${y * 100}%`);
    event.currentTarget.style.setProperty("--move-x", `${(x - 0.5) * 28}px`);
    event.currentTarget.style.setProperty("--move-y", `${(y - 0.5) * 28}px`);
  }

  return (
    <main className="auth-page" onPointerMove={handlePointerMove}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="auth-card">
        <AuthVisual />

        <section className="auth-panel">
          <header className="auth-header">
            <Link className="mode-link" href={isSignup ? "/signin" : "/signup"}>
              <span aria-hidden="true">◎</span>
              {isSignup ? "Sign In" : "Sign Up"}
            </Link>
          </header>

          <AuthForm mode={mode} />

          <footer className="auth-footer">
            <span>© 2026 DocuTrace</span>
            <div>
              <button type="button">Contact</button>
              <button type="button">English⌄</button>
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}
