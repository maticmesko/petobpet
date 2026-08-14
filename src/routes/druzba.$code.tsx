import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { previewInvite, joinGroupByCode } from "@/lib/druzbe.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/druzba/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Družba ${params.code} — Top5 ob 5` },
      { name: "description", content: "Pridruži se zasebni družbi in tekmuj s prijatelji, družino ali sodelavci." },
      { property: "og:title", content: `Pridruži se družbi ${params.code}` },
      { property: "og:description", content: "Zasebno tekmovanje v dnevnih ugankah Top5 ob 5." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `https://petobpet.lovable.app/druzba/${params.code}` },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InvitePage,
});

function InvitePage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<{ user: { id: string } } | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ? { user: { id: data.session.user.id } } : null));
    const sub = supabase.auth.onAuthStateChange((_, s) => setSession(s ? { user: { id: s.user.id } } : null));
    return () => sub.data.subscription.unsubscribe();
  }, []);

  const preview = useQuery({
    queryKey: ["invite-preview", code],
    queryFn: () => previewInvite({ data: { code } }),
  });

  const join = useMutation({
    mutationFn: () => joinGroupByCode({ data: { code } }),
    onSuccess: (r) => navigate({ to: "/druzbe/$id", params: { id: r.groupId }, replace: true }),
  });

  const returnPath = `/druzba/${code}`;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md sm:max-w-xl px-5 sm:px-8 pt-8">
        <Link to="/" className="eyebrow text-muted-foreground hover:text-foreground">← Domov</Link>
        <header className="mt-6 border-t border-b border-foreground py-6 text-center">
          <div className="eyebrow text-muted-foreground">Povabilo v družbo</div>
          {preview.isLoading ? (
            <div className="mt-3 text-sm text-muted-foreground">Nalagam…</div>
          ) : preview.data ? (
            <>
              <div className="mt-3 text-5xl">{preview.data.emoji ?? "👥"}</div>
              <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight">{preview.data.name}</h1>
              <div className="mt-2 eyebrow text-muted-foreground">
                {preview.data.memberCount} {preview.data.memberCount === 1 ? "član" : preview.data.memberCount === 2 ? "člana" : "članov"}
              </div>
            </>
          ) : (
            <h1 className="mt-3 font-serif text-2xl font-bold">Povabilo ne obstaja</h1>
          )}
        </header>

        <div className="mt-8">
          {preview.data && session === null && (
            <Link
              to="/prijava"
              search={{ next: returnPath }}
              className="block w-full rounded-full bg-primary px-5 py-3.5 text-center text-sm font-bold text-primary-foreground"
            >
              Pridruži se z Googlom
            </Link>
          )}
          {preview.data && session && (
            <button
              onClick={() => join.mutate()}
              disabled={join.isPending}
              className="w-full rounded-full bg-primary px-5 py-3.5 text-center text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              {join.isPending ? "Pridružujem…" : "Pridruži se"}
            </button>
          )}
          {join.error && <div className="mt-3 text-center text-xs text-red-600">{(join.error as Error).message}</div>}
        </div>

        <p className="mt-10 text-center eyebrow text-muted-foreground">
          Rezultatov drugih ne vidiš, dokler danes ne odigraš svojih ugank.
        </p>
      </div>
    </main>
  );
}
