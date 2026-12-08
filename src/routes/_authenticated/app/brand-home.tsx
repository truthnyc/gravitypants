import { createFileRoute, redirect } from "@tanstack/react-router";
import { legacyAppDestination } from "@/lib/app-navigation";
export const Route = createFileRoute("/_authenticated/app/brand-home")({
  beforeLoad: ({ location }) => { throw redirect({ href: legacyAppDestination(location.href), statusCode: 301, replace: true }); },
});
