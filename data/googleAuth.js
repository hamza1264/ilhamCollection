export const GOOGLE_OAUTH_COOKIE_PATH = "/api/auth/google";

export const GOOGLE_OAUTH_COOKIE_NAMES = [
  "google_oauth_state",
  "google_oauth_nonce",
  "google_oauth_verifier",
  "google_oauth_return_to",
  "google_oauth_mode",
];

const CUSTOMER_RETURN_PATHS = ["/checkout", "/checkout?buyNow=1"];

export function getCustomerReturnTo(value) {
  return CUSTOMER_RETURN_PATHS.includes(value) ? value : "/customerDashboard";
}

export function isGoogleAuthConfigured() {
  if (
    !process.env.GOOGLE_CLIENT_ID ||
    !process.env.GOOGLE_CLIENT_SECRET ||
    !process.env.APP_URL
  ) {
    return false;
  }

  try {
    const appUrl = new URL(process.env.APP_URL);
    return (
      appUrl.protocol === "https:" ||
      (appUrl.protocol === "http:" && appUrl.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

export function getGoogleOAuthConfig() {
  if (!isGoogleAuthConfigured()) {
    throw new Error(
      "Google sign-in requires GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and a valid APP_URL."
    );
  }

  return {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: new URL(
      "/api/auth/google/callback",
      process.env.APP_URL
    ).toString(),
    appUrl: process.env.APP_URL,
  };
}
