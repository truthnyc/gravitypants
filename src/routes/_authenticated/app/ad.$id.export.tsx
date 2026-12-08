import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ExportPage } from "@/components/export/ExportPage";
import { useProject } from "@/lib/stillframe/data";

export const Route = createFileRoute("/_authenticated/app/ad/$id/export")({
  head: () => ({
    meta: [
      { title: "Export reel — Gravity Pants" },
      { name: "description", content: "Save your reel as MP4 videos and animated GIFs for every social channel." },
      { property: "og:title", content: "Export reel — Gravity Pants" },
      { property: "og:description", content: "Save your reel as MP4 videos and animated GIFs for every channel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ExportRoute,
});

function ExportRoute() {
  const { id } = Route.useParams();
  const { data, isLoading } = useProject(id);
  if (isLoading) return <div className="h-dvh bg-canvas" aria-busy="true" />;
  if (!data || !data.frames.length) {
    return (
      <main className="flex h-dvh items-center justify-center px-4 sm:px-8">
        <div className="max-w-[400px] rounded-sm bg-card p-10 text-center shadow-card">
          <h1 className="text-[22px] font-bold tracking-[-0.02em]">This reel isn't available</h1>
          <p className="mt-2 text-[14px] text-secondary-text">It may have been moved to the trash.</p>
          <Button asChild variant="plain" className="mt-6">
            <Link to="/app/reels">Back to Reels</Link>
          </Button>
        </div>
      </main>
    );
  }
  const { frames, ...project } = data;
  return <ExportPage key={id} project={project} frames={frames} />;
}
