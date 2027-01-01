"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError, apiRequest } from "../../lib/api-client";
import { ChatUploads } from "./chat-uploads";

type WorkspaceView = "chat" | "library" | "settings";
type WorkspaceTheme = "dark" | "light";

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
  const [activeView, setActiveView] = useState<WorkspaceView>("chat");
  const [theme, setTheme] = useState<WorkspaceTheme>("dark");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("knowledge-assistant-theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      const frame = window.requestAnimationFrame(() => setTheme(savedTheme));
      return () => window.cancelAnimationFrame(frame);
    }
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) {
      return;
    }

    function closeOnOutsideClick(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !profileMenuRef.current?.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileMenuOpen]);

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

  function changeTheme(nextTheme: WorkspaceTheme) {
    setTheme(nextTheme);
    window.localStorage.setItem("knowledge-assistant-theme", nextTheme);
  }

  const viewTitle =
    activeView === "settings"
      ? "Settings"
      : activeView === "library"
        ? "Library"
        : "New chat";

  return (
    <main className="dashboard-page">
      <div className="workspace-shell" data-theme={theme}>
        <aside className="workspace-sidebar">
          <button
            className="workspace-brand"
            type="button"
            onClick={() => setActiveView("chat")}
            aria-label="DocuTrace home, start a new chat"
          >
            <span className="workspace-brand-mark">
              <Image
                src="/docu-logo.png"
                alt=""
                width={36}
                height={36}
                priority
              />
            </span>
            <span>DocuTrace</span>
          </button>

          <button
            className="workspace-new-chat"
            type="button"
            onClick={() => setActiveView("chat")}
          >
            <span aria-hidden="true">+</span>
            New chat
          </button>

          <nav className="workspace-nav" aria-label="Workspace">
            <button
              className={`workspace-nav-link${activeView === "library" ? " workspace-nav-active" : ""}`}
              type="button"
              onClick={() => setActiveView("library")}
              aria-current={activeView === "library" ? "page" : undefined}
            >
              <span className="workspace-nav-indicator" aria-hidden="true" />
              Library
            </button>
            <button
              className={`workspace-nav-link${activeView === "settings" ? " workspace-nav-active" : ""}`}
              type="button"
              onClick={() => setActiveView("settings")}
              aria-current={activeView === "settings" ? "page" : undefined}
            >
              <span className="workspace-nav-indicator" aria-hidden="true" />
              Settings
            </button>
          </nav>

          <section className="workspace-sidebar-section">
            <p className="workspace-sidebar-label">RECENT CHATS</p>
            <p className="workspace-sidebar-note">
              No conversations yet. Your chats will appear here.
            </p>
          </section>
        </aside>

        <section className="workspace-content" id="workspace">
          <header className="workspace-topbar">
            <div className="workspace-topbar-title">
              <span className="workspace-topbar-kicker">DOCUTRACE</span>
              <h1 className="workspace-topbar-name">{viewTitle}</h1>
            </div>
            {!loading && user && (
              <div className="workspace-account" ref={profileMenuRef}>
                <button
                  className="workspace-account-avatar"
                  type="button"
                  aria-label={`Open profile settings for ${user.name}`}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  onClick={() => setProfileMenuOpen((open) => !open)}
                >
                  <span aria-hidden="true">
                    {user.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part.charAt(0).toUpperCase())
                      .join("") || "U"}
                  </span>
                </button>
                {profileMenuOpen && (
                  <div className="profile-menu" role="menu" aria-label="Profile settings">
                    <div className="profile-menu-identity">
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveView("settings");
                        setProfileMenuOpen(false);
                      }}
                    >
                      Account settings
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={loggingOut}
                      onClick={() => {
                        setProfileMenuOpen(false);
                        void handleLogout();
                      }}
                    >
                      {loggingOut ? "Logging out..." : "Log out"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </header>

          {loading ? (
            <p className="workspace-state" role="status">
              Loading your workspace...
            </p>
          ) : !user ? (
            <section className="workspace-state workspace-state-error" role="alert">
              <p className="dashboard-eyebrow">WORKSPACE UNAVAILABLE</p>
              <h1>We couldn’t load your account.</h1>
              <p>{error || "Please sign in again to continue."}</p>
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
            </section>
          ) : (
            <div className="workspace-scroll">
              {error && (
                <p className="workspace-feedback" role="alert">
                  {error}
                </p>
              )}
              {activeView === "chat" ? (
                <>
                  <section
                    className="chat-welcome"
                    aria-labelledby="chat-welcome-heading"
                  >
                    <p className="assistant-label">DOCUTRACE ASSISTANT</p>
                    <h2 id="chat-welcome-heading">Welcome, {user.name}.</h2>
                    <p>
                      Upload a PDF or TXT file (up to 10 MB) with the plus button.
                      Your recent uploads will appear here in chat.
                    </p>
                  </section>
                  <ChatUploads />
                </>
              ) : activeView === "library" ? (
                <ChatUploads showComposer={false} showLibraryActions />
              ) : (
                <section className="settings-panel" aria-labelledby="settings-heading">
                  <div>
                    <p className="dashboard-eyebrow">ACCOUNT</p>
                    <h2 id="settings-heading">Account settings</h2>
                    <p className="settings-email">{user.email}</p>
                  </div>
                  <p className="settings-note">
                    Password changes aren’t available yet.
                  </p>
                  <div className="theme-setting">
                    <div>
                      <strong>Appearance</strong>
                      <span>Choose how your workspace looks.</span>
                    </div>
                    <div className="theme-switch" role="group" aria-label="Theme">
                      <button
                        type="button"
                        className={theme === "light" ? "theme-choice-active" : ""}
                        onClick={() => changeTheme("light")}
                        aria-pressed={theme === "light"}
                      >
                        Light
                      </button>
                      <button
                        type="button"
                        className={theme === "dark" ? "theme-choice-active" : ""}
                        onClick={() => changeTheme("dark")}
                        aria-pressed={theme === "dark"}
                      >
                        Dark
                      </button>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
