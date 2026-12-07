"use client";

import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FcGoogle } from "react-icons/fc";
import styles from "./Auth.module.css";

export default function AuthForm({
  initialMode = "login",
  isConfigured,
  googleConfigured = false,
  authConfigured = true,
  adminOnly = false,
  googleError = "",
  returnTo = "/customerDashboard",
}) {
  const router = useRouter();
  const [mode, setMode] = useState(
    adminOnly || initialMode !== "signup" ? "login" : initialMode
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    googleError === "existing"
      ? "This email is already linked to a different Google account."
      : googleError === "not_registered"
        ? "No account was found. Please sign up to create your account."
      : googleError === "cancelled"
        ? "Google sign-in was cancelled."
        : googleError === "unavailable"
          ? "Google sign-in is not configured yet. Please contact the store administrator."
          : googleError === "failed"
            ? "Google sign-in could not be completed. Please try again."
            : ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSignup = mode === "signup";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Unable to sign in. Please try again.");
        return;
      }

      router.replace(returnTo);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className={styles.card}>
      <div className={styles.cardIcon} aria-hidden="true">
        <LockKeyhole size={21} strokeWidth={1.8} />
      </div>
      <p className={styles.eyebrow}>
        {adminOnly ? "ILHAM COLLECTION · ADMIN" : "ILHAM COLLECTION ACCOUNT"}
      </p>
      <h1 className={styles.title}>
        {adminOnly
          ? "Admin sign in"
          : isSignup
            ? "Create your account"
            : "Welcome back"}
      </h1>
      <p className={styles.description}>
        {adminOnly
          ? "Sign in with the admin credentials configured for this store."
          : isSignup
              ? "Create your account with Google to keep your orders and outfits in one place."
              : "Continue with Google to shop with ILHAM COLLECTION."}
      </p>

      {adminOnly && !isConfigured && (
        <p className={styles.setupNotice} role="status">
          {authConfigured
            ? "Admin login needs ADMIN_EMAILS and an ADMIN_PASSWORD of at least 12 characters in your .env file."
            : "Account access needs MongoDB configuration. Set MONGODB_URI, MONGODB_DB_NAME, and AUTH_SECRET in your environment settings."}
        </p>
      )}

      {!adminOnly && !googleConfigured && (
        <p className={styles.setupNotice} role="status">
          Google sign-in needs MongoDB and Google OAuth configuration. Set
          MONGODB_URI, MONGODB_DB_NAME, AUTH_SECRET, GOOGLE_CLIENT_ID,
          GOOGLE_CLIENT_SECRET, and APP_URL in your environment settings.
        </p>
      )}

      {!adminOnly && (
        <div className={styles.tabs} role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={!isSignup}
            className={!isSignup ? styles.activeTab : ""}
            onClick={() => {
              setMode("login");
              setNotice("");
            }}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isSignup}
            className={isSignup ? styles.activeTab : ""}
            onClick={() => {
              setMode("signup");
              setNotice("");
            }}
          >
            Sign up
          </button>
        </div>
      )}

      {adminOnly && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <label>
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Password
            <span className={styles.passwordInput}>
              <input
                autoComplete="current-password"
                maxLength={1024}
                minLength={12}
                onChange={(event) => setPassword(event.target.value)}
                required
                type={showPassword ? "text" : "password"}
                value={password}
              />
              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowPassword((isVisible) => !isVisible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </span>
            <span className={styles.hint}>Use at least 12 characters.</span>
          </label>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <button
            className={styles.submit}
            disabled={isSubmitting || !isConfigured}
            type="submit"
          >
            {isSubmitting ? "Please wait..." : "Log in"}
          </button>
        </form>
      )}

      {!adminOnly && (
        <>
          {notice && (
            <p className={styles.error} role="alert">
              {notice}
            </p>
          )}
          {googleConfigured ? (
            <a
              className={styles.googleButton}
              href={`/api/auth/google?mode=${isSignup ? "signup" : "login"}&returnTo=${encodeURIComponent(returnTo)}`}
            >
              <FcGoogle aria-hidden="true" size={20} />
              Continue with Google
            </a>
          ) : (
            <button
              className={styles.googleButton}
              disabled
              title="Google sign-in is not configured."
              type="button"
            >
              <FcGoogle aria-hidden="true" size={20} />
              Continue with Google
            </button>
          )}
        </>
      )}
    </section>
  );
}
