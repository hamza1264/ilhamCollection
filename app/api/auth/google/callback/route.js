import { errors, createRemoteJWKSet, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { createSession, isAuthConfigured } from "@/data/auth";
import {
  getCustomerReturnTo,
  getGoogleOAuthConfig,
  GOOGLE_OAUTH_COOKIE_NAMES,
  GOOGLE_OAUTH_COOKIE_PATH,
  isGoogleAuthConfigured,
} from "@/data/googleAuth";
import { isValidEmail } from "@/data/authRequest";
import { getDatabase } from "@/data/mongodb";

export const runtime = "nodejs";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

function getLoginUrl(appUrl, { google, mode }) {
  const loginUrl = new URL("/login", appUrl);
  loginUrl.searchParams.set("google", google);
  if (mode === "signup") loginUrl.searchParams.set("mode", "signup");
  return loginUrl;
}

function clearOAuthCookies(cookieStore) {
  for (const name of GOOGLE_OAUTH_COOKIE_NAMES) {
    cookieStore.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: GOOGLE_OAUTH_COOKIE_PATH,
      maxAge: 0,
    });
  }
}

export async function GET(request) {
  const cookieStore = await cookies();
  const requestUrl = new URL(request.url);
  const appUrl = isGoogleAuthConfigured()
    ? new URL(process.env.APP_URL).origin
    : requestUrl.origin;
  const mode = cookieStore.get("google_oauth_mode")?.value;
  const storedState = cookieStore.get("google_oauth_state")?.value;
  const state = requestUrl.searchParams.get("state");

  if (!isAuthConfigured() || !isGoogleAuthConfigured()) {
    clearOAuthCookies(cookieStore);
    return Response.redirect(
      getLoginUrl(appUrl, { google: "unavailable", mode })
    );
  }

  const { clientId, clientSecret, redirectUri } = getGoogleOAuthConfig();
  if (!state || !storedState || state !== storedState) {
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  if (requestUrl.searchParams.has("error")) {
    clearOAuthCookies(cookieStore);
    return Response.redirect(
      getLoginUrl(appUrl, { google: "cancelled", mode })
    );
  }

  const code = requestUrl.searchParams.get("code");
  const nonce = cookieStore.get("google_oauth_nonce")?.value;
  const verifier = cookieStore.get("google_oauth_verifier")?.value;
  if (!code || !nonce || !verifier) {
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  let tokenResponse;
  try {
    tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Could not exchange the Google authorization code.", error);
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  if (!tokenResponse.ok) {
    console.error(
      "Google authorization code exchange failed.",
      tokenResponse.status
    );
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  const tokens = await tokenResponse.json();
  if (typeof tokens.id_token !== "string") {
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  let identity;
  try {
    const result = await jwtVerify(tokens.id_token, googleKeys, {
      algorithms: ["RS256"],
      audience: clientId,
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      nonce,
    });
    identity = result.payload;
  } catch (error) {
    if (!(error instanceof errors.JOSEError)) {
      console.error("Could not verify the Google identity token.", error);
    }
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  if (
    typeof identity.sub !== "string" ||
    identity.sub.length > 255 ||
    typeof identity.email !== "string" ||
    !isValidEmail(identity.email) ||
    identity.email_verified !== true
  ) {
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  const email = identity.email.trim().toLowerCase();
  const fallbackName = email.split("@")[0];
  const name =
    typeof identity.name === "string" && identity.name.trim().length >= 2
      ? identity.name.trim().slice(0, 80)
      : (fallbackName || "Google User").slice(0, 80);

  const database = await getDatabase();
  const users = database.collection("users");
  await users.createIndex({ email: 1 }, { unique: true });
  await users.createIndex(
    { googleSub: 1 },
    {
      unique: true,
      partialFilterExpression: { googleSub: { $type: "string" } },
    }
  );

  let user = await users.findOne({ googleSub: identity.sub });
  if (user && user.email !== email) {
    clearOAuthCookies(cookieStore);
    return Response.redirect(getLoginUrl(appUrl, { google: "failed", mode }));
  }

  if (!user) {
    const existingEmailUser = await users.findOne({ email });
    if (existingEmailUser) {
      if (existingEmailUser.googleSub === identity.sub) {
        user = existingEmailUser;
      } else {
        try {
          await users.updateOne(
            {
              _id: existingEmailUser._id,
              email,
              $or: [{ googleSub: { $exists: false } }, { googleSub: null }],
            },
            {
              $set: {
                googleSub: identity.sub,
                authProvider: "google",
              },
              $unset: { passwordHash: "" },
            }
          );
        } catch (error) {
          if (error?.code !== 11000) throw error;
        }

        user = await users.findOne({ _id: existingEmailUser._id, email });
        if (user?.googleSub !== identity.sub) {
          user = await users.findOne({ googleSub: identity.sub, email });
        }

        if (!user) {
          clearOAuthCookies(cookieStore);
          return Response.redirect(
            getLoginUrl(appUrl, { google: "existing", mode })
          );
        }
      }
    }

    if (!user && mode !== "signup") {
      clearOAuthCookies(cookieStore);
      return Response.redirect(
        getLoginUrl(appUrl, { google: "not_registered", mode: "signup" })
      );
    }

    if (!user) {
      try {
        const createdAt = new Date();
        const result = await users.insertOne({
          name,
          email,
          googleSub: identity.sub,
          authProvider: "google",
          createdAt,
        });
        user = {
          _id: result.insertedId,
          name,
          email,
        };
      } catch (error) {
        if (error?.code !== 11000) throw error;

        user = await users.findOne({ googleSub: identity.sub });
        if (!user || user.email !== email) {
          clearOAuthCookies(cookieStore);
          return Response.redirect(
            getLoginUrl(appUrl, { google: "existing", mode })
          );
        }
      }
    }
  }

  await createSession({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  });

  const returnTo = getCustomerReturnTo(
    cookieStore.get("google_oauth_return_to")?.value
  );
  clearOAuthCookies(cookieStore);
  return Response.redirect(new URL(returnTo, appUrl));
}
