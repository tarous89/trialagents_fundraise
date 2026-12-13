// Authorization endpoint named in the Fundraise ChatGPT plugin's mcp.json (authorizationUrl). ChatGPT may leave out the
// RFC 8707 resource parameter when the plugin declares its OAuth URLs, so a missing resource is set to the Fundraise
// ChatGPT resource before handing over to the shared /oauth/authorize, which validates and runs the request unchanged.
// Staged from tarous89/trialagents_fundraise (integration/intel-app/app), as Feasibility's.
import { NextRequest, NextResponse } from "next/server";
import { oauthIssuer } from "@/app/lib/oauth-config";
import { fundraiseResource } from "@/app/lib/fundraise-resource";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  const target = new URL("/oauth/authorize", oauthIssuer());
  target.search = request.nextUrl.search;
  if (!target.searchParams.get("resource")?.trim()) target.searchParams.set("resource", fundraiseResource(true));
  return NextResponse.redirect(target, 302);
}
