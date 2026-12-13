export async function register() {
  try {
    if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD) {
      console.error("[config] ADMIN_PASSWORD is not set - admin login is disabled");
    }
    if (!process.env.NEXT_PUBLIC_SITE_URL) {
      console.warn(
        "[config] NEXT_PUBLIC_SITE_URL is not set - canonicals fall back to https://shiviehealing.com"
      );
    }
  } catch {
    // Never throw from instrumentation
  }
}
