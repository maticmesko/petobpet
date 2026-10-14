import { createFileRoute, redirect } from "@tanstack/react-router";

// Short URL — permanently redirects to the unified /igra/ path.
export const Route = createFileRoute("/sudoku")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/igra/sudoku", search: search as never, statusCode: 301 });
  },
});
