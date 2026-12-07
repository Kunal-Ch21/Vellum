/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect } from "react";
import { installUISounds } from "@/lib/ui-audio";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { NotFound } from "@/components/site/NotFound";
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  notFoundComponent: NotFound,
  errorComponent: ErrorPage,
});
function Root() {
  useEffect(() => installUISounds(), []);
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster position="bottom-center" />
    </QueryClientProvider>
  );
}
function ErrorPage({ reset }: ErrorComponentProps) {
  return (
    <main className="site-error">
      <h1>Let’s try that again.</h1>
      <p>Your local notes have not been cleared.</p>
      <button onClick={reset}>Try again</button>
      <a href="/">Back to home</a>
    </main>
  );
}
