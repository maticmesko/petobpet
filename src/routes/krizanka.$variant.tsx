import { createFileRoute, redirect } from "@tanstack/react-router";

// Legacy short URL — permanently redirects to the unified /igra/ path.
export const Route = createFileRoute("/krizanka/$variant")({
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: "/igra/krizanka/$variant",
      params,
      search: search as never,
      statusCode: 301,
    });
  },
});
