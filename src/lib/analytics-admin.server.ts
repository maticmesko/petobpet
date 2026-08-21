/**
 * Admin dostop za analitične strežniške funkcije.
 * Ta datoteka je *.server in nikoli ne pride v brskalnikov paket.
 */
export { requireAdminAccess as requireAnalyticsAdmin } from "@/lib/admin-security.server";
