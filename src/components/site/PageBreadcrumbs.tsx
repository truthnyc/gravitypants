import { Fragment } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { breadcrumbTrail } from "@/lib/site/breadcrumbs";
import { PAGE_METADATA } from "@/lib/site/page-metadata";
import { cn } from "@/lib/utils";

type PageData = {
  post?: { title?: string };
  brand?: { name?: string };
  guide?: { title?: string };
  reel?: { title?: string; displayTitle?: string | null };
};

export function PageBreadcrumbs({ area = "public", aimante = false }: { area?: "public" | "admin"; aimante?: boolean }) {
  const { pathname, data } = useRouterState({ select: (s) => ({ pathname: s.location.pathname, data: s.matches.at(-1)?.loaderData as PageData | undefined }) });
  const title = data?.post?.title || data?.brand?.name || data?.guide?.title || data?.reel?.displayTitle || data?.reel?.title || PAGE_METADATA[pathname]?.title.split(" | ")[0];
  const crumbs = breadcrumbTrail(pathname, area, title, aimante);
  if (!crumbs.length) return null;
  return (
    <Breadcrumb aria-label="Breadcrumb" className={cn("min-w-0", area === "admin" ? "mb-4" : "mx-auto w-full max-w-[1280px] px-4 pt-4 sm:px-8 lg:px-10")}>
      <BreadcrumbList className="gap-x-1 gap-y-0 text-[13px] text-secondary-text sm:gap-x-1">
        {crumbs.map((crumb, index) => <Fragment key={crumb.to}>
          {index > 0 && <BreadcrumbSeparator className="shrink-0 [&>svg]:stroke-[1.7]" />}
          <BreadcrumbItem className="min-w-0 max-w-full">
            {index === crumbs.length - 1
              ? <BreadcrumbPage className="min-w-0 break-words py-2 text-secondary-text [overflow-wrap:anywhere]">{crumb.label}</BreadcrumbPage>
              : <BreadcrumbLink asChild><Link to={crumb.to as "/"} activeOptions={{ exact: true }} className="inline-flex min-h-11 items-center rounded-lg px-1 text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{crumb.label}</Link></BreadcrumbLink>}
          </BreadcrumbItem>
        </Fragment>)}
      </BreadcrumbList>
    </Breadcrumb>
  );
}