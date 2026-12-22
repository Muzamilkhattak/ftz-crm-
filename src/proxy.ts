import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";

const PUBLIC_PATHS = new Set([
  "/",
  "/login",
]);

const PUBLIC_PREFIXES = [
  "/api/auth",
  "/api/health",
  "/api/chat",
  "/_next",
  "/images",
  "/uploads",
];

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname) || pathname === "/favicon.ico") {
    return true;
  }
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Check for NextAuth session
  const session = await auth();
  if (!session?.user) {
    const loginUrl = new URL("/login", request.url);
    if (pathname.startsWith("/") && !pathname.startsWith("//")) {
      loginUrl.searchParams.set("callbackUrl", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
