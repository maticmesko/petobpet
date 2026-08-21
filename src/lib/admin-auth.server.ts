// Server-only admin access check. Vsa logika je v admin-security.server.ts.
export { hasAdminAccess, requireAdminAccess as requireAdmin } from "@/lib/admin-security.server";
