import { NextResponse } from "next/server";
import { getAuthServer } from "@/lib/auth-server";

function misconfiguredResponse() {
  return NextResponse.json(
    {
      error: "Convex backend is not configured. Set NEXT_PUBLIC_CONVEX_URL and NEXT_PUBLIC_CONVEX_SITE_URL.",
    },
    { status: 503 },
  );
}

export async function GET(request: Request) {
  if (!process.env.NEXT_PUBLIC_CONVEX_SITE_URL && !process.env.CONVEX_SITE_URL) {
    return misconfiguredResponse();
  }
  return getAuthServer().handler.GET(request);
}

export async function POST(request: Request) {
  if (!process.env.NEXT_PUBLIC_CONVEX_SITE_URL && !process.env.CONVEX_SITE_URL) {
    return misconfiguredResponse();
  }
  return getAuthServer().handler.POST(request);
}
