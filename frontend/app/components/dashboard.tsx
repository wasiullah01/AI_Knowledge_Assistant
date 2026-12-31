"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, apiRequest } from "../../lib/api-client";

type User = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

function isSessionResponse(value: unknown): value is { user: User } {
  if (typeof value !== "object" || value === null || !("user" in value)) {
    return false;
  }

  const user = value.user;
  return (
    typeof user === "object" &&
    user !== null &&
    "id" in user &&
    typeof user.id === "string" &&
    "name" in user &&
    typeof user.name === "string" &&
    "email" in user &&
    typeof user.email === "string" &&
    "createdAt" in user &&
    typeof user.createdAt === "string"
  );
}

export function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    apiRequest("auth/me")
      .then((response) => {
        if (!isSessionResponse(response)) {
          throw new Error("The API returned an invalid session.");
        }
        if (active) {
          setUser(response.user);
        }
      })
      .catch((requestError: unknown) => {
        if (!active) {
          return;
        }

        if (requestError instanceof ApiError && requestError.status === 401) {
          router.replace("/signin");
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load your account.",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [retry, router]);

  async function handleLogout() {
    setError("");
    setLoggingOut(true);

    try {
      await apiRequest("auth/logout", { method: "POST" });
      router.replace("/signin");
      router.refresh();
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "Unable to sign out. Please try again.",
      );
      setLoggingOut(false);
    }
  }

  return (
    <main className="dashboard-page">
      <section className="dashboard-card">
        <header className="dashboard-header">
          <span className="dashboard-brand">DocuTrace</span>
          {!loading && user && (
            <button
              className="dashboard-logout"
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          )}
        </header>

        {loading ? (
          <p className="dashboard-message" role="status">
            Loading your account...
          </p>
        ) : error ? (
          <div className="dashboard-message" role="alert">
            <p>{error}</p>
            <button
              className="dashboard-retry"
              type="button"
              onClick={() => {
                setLoading(true);
                setError("");
                setRetry((value) => value + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : user ? (
          <div className="dashboard-welcome">
            <p className="dashboard-eyebrow">YOUR KNOWLEDGE WORKSPACE</p>
            <h1>Welcome, {user.name}</h1>
            <p>You’re signed in as {user.email}.</p>
          </div>
        ) : null}
      </section>
    </main>
  );
}
