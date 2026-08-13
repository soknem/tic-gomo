export { default } from "next-auth/middleware";

// Everything except these paths requires a logged-in session.
// This is what makes the site "show login first" on a fresh visit.
export const config = {
  matcher: [
    "/((?!login|api/auth|api/og|_next/static|_next/image|favicon.ico|og-default.png).*)"
  ]
};
