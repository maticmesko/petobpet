import { createFileRoute, redirect } from "@tanstack/react-router";

// Legacy short URL — permanently redirects to the unified /igra/ path.
export const Route = createFileRoute("/kraljice")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/igra/kraljice", search: search as never, statusCode: 301 });
  },
});
