import { createMiddleware } from "@tanstack/react-start";

export const ADMIN_TOKEN_STORAGE_KEY = "top5-admin-token";

export const attachAdminToken = createMiddleware({ type: "function" }).client(
  async ({ filename, next }) => {
    if (!filename.includes("admin.functions")) return next();

    const token = window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    return next({
      headers: token ? { "x-top5-admin-token": token } : {},
    });
  },
);