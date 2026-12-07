/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createFileRoute } from "@tanstack/react-router";
import { Home } from "@/components/site/Home";
export const Route = createFileRoute("/")({ component: Home });
