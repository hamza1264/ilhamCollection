import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { isAuthConfigured } from "@/data/auth";
import {
  getCustomerReturnTo,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_COOKIE_PATH,
  isGoogleAuthConfigured,
} from "@/data/googleAuth";

export const runtime = "nodejs";

const COOKIE_MAX_AGE = 10 * 60;

export async function GET(request) {
  const requestUrl = new URL(request.url);
  const loginUrl = new URL("/login", requestUrl);

  if (!isAuthConfigured() || !isGoogleAuthConfigured()) {
    loginUrl.searchParams.set("google", "unavailable");
    return Response.redirect(loginUrl);
  }

  const { clientId, redirectUri } = getGoogleOAuthConfig();
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const mode = requestUrl.searchParams.get("mode") === "signup" ? "signup" : "login";
  const returnTo = getCustomerReturnTo(requestUrl.searchParams.get("returnTo"));
  const cookieStore = await cookies();
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: GOOGLE_OAUTH_COOKIE_PATH,
    maxAge: COOKIE_MAX_AGE,
  };

  cookieStore.set("google_oauth_state", state, cookieOptions);
  cookieStore.set("google_oauth_nonce", nonce, cookieOptions);
  cookieStore.set("google_oauth_verifier", verifier, cookieOptions);
  cookieStore.set("google_oauth_return_to", returnTo, cookieOptions);
  cookieStore.set("google_oauth_mode", mode, cookieOptions);

  const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorizationUrl.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  return Response.redirect(authorizationUrl);
}
