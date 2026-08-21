import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { claimOrCreateUser, startSession } from "@/lib/auth";

// GET /api/auth/callback/google — Google redirects here after consent.
export async function GET(req: NextRequest) {
  const origin = process.env.APP_URL ?? new URL(req.url).origin;
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const store = await cookies();
  const savedState = store.get("oauth_state")?.value;
  store.delete("oauth_state");

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${origin}/?auth_error=state`);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: `${origin}/api/auth/callback/google`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    return NextResponse.redirect(`${origin}/?auth_error=token`);
  }

  const { id_token } = (await tokenRes.json()) as { id_token?: string };
  if (!id_token) return NextResponse.redirect(`${origin}/?auth_error=token`);

  // The id_token came directly from Google over TLS, so decoding the payload
  // without signature verification is safe here.
  const claims = JSON.parse(Buffer.from(id_token.split(".")[1], "base64url").toString()) as {
    sub: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  const userId = await claimOrCreateUser({
    google_sub: claims.sub,
    email: claims.email_verified ? claims.email ?? null : null,
    name: claims.name ?? null,
    picture: claims.picture ?? null,
    is_guest: false,
  });
  await startSession(userId);
  return NextResponse.redirect(`${origin}/`);
}
