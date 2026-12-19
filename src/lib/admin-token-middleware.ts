import { createMiddleware } from "@tanstack/react-start";

export const ADMIN_TOKEN_STORAGE_KEY = "top5-admin-token";

export const attachAdminToken = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    // Med izrisom na strežniku brskalnikove shrambe ni.
    const token = typeof window === "undefined" ? null : window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    return next({
      headers: token ? { "x-top5-admin-token": token } : {},
    });
  },
);