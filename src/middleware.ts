import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request Content-Security-Policy with a nonce.
 *
 * Next.js reads the `content-security-policy` request header, extracts the
 * nonce and applies it to the framework's own inline scripts, which lets us
 * avoid `'unsafe-inline'` for scripts entirely.
 *
 * Only the Stripe origins that are actually required are allow-listed. No
 * analytics, tag-manager or session-recording origins are permitted.
 */
const STRIPE_SCRIPT_ORIGINS = "https://js.stripe.com";
const STRIPE_FRAME_ORIGINS = "https://js.stripe.com https://hooks.stripe.com";
const STRIPE_CONNECT_ORIGINS = "https://api.stripe.com https://maps.googleapis.com";
const STRIPE_IMAGE_ORIGINS = "https://*.stripe.com";

function buildContentSecurityPolicy(nonce: string, isDevelopment: boolean): string {
  // Next.js injects an inline dev-overlay/eval-based HMR runtime in development.
  const scriptSrc = isDevelopment
    ? `'self' 'nonce-${nonce}' 'unsafe-eval' ${STRIPE_SCRIPT_ORIGINS}`
    : `'self' 'nonce-${nonce}' 'strict-dynamic' ${STRIPE_SCRIPT_ORIGINS}`;

  const directives = [
    `default-src 'self'`,
    `script-src ${scriptSrc}`,
    // Stripe Elements injects styles into its own iframes; the host page still
    // needs inline styles for Tailwind's CSS custom-property theming.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data: ${STRIPE_IMAGE_ORIGINS}`,
    `font-src 'self' data:`,
    `connect-src 'self' ${STRIPE_CONNECT_ORIGINS}`,
    `frame-src ${STRIPE_FRAME_ORIGINS}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `worker-src 'self' blob:`,
    `manifest-src 'self'`,
  ];

  if (!isDevelopment) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

/**
 * Serve the dashboard from the app subdomain.
 *
 * `app.sofra.jo/tables` and `sofra.jo/app/tables` are the same page: the
 * subdomain is rewritten onto the `/app` path rather than duplicated as a
 * second route tree. Rewriting, not redirecting, so the address bar keeps
 * saying `app.` — the subdomain is the point.
 *
 * In development there is no subdomain, so `/app/...` is reached directly
 * and this does nothing.
 */
const APP_SUBDOMAIN = "app.";

function dashboardRewrite(request: NextRequest): URL | null {
  const host = request.headers.get("host")?.toLowerCase() ?? "";

  if (!host.startsWith(APP_SUBDOMAIN)) {
    return null;
  }

  const { pathname } = request.nextUrl;

  // Already under /app — either an internal rewrite or someone typing the
  // long form at the short host. Leave it alone rather than doubling it up.
  if (pathname === "/app" || pathname.startsWith("/app/")) {
    return null;
  }

  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? "/app" : `/app${pathname}`;
  return url;
}

export function middleware(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDevelopment = process.env.NODE_ENV === "development";
  const csp = buildContentSecurityPolicy(nonce, isDevelopment);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const rewrite = dashboardRewrite(request);

  const response = rewrite
    ? NextResponse.rewrite(rewrite, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("content-security-policy", csp);

  // The dashboard is a signed-in tool, not a page to be indexed or framed.
  if (rewrite || request.nextUrl.pathname.startsWith("/app")) {
    response.headers.set("x-robots-tag", "noindex, nofollow");
    response.headers.set("referrer-policy", "same-origin");
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Apply to every document request except static assets and the image
     * optimizer, which do not execute scripts.
     */
    {
      source: "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
