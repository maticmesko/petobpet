import { createFileRoute, redirect } from "@tanstack/react-router";

// Legacy short URL — permanently redirects to the unified /igra/ path.
export const Route = createFileRoute("/puscice")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/igra/puscice", search: search as never, statusCode: 301 });
  },
});
