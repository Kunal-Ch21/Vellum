import { createFileRoute } from "@tanstack/react-router";
import { Roadmap } from "@/components/site/Roadmap";

export const Route = createFileRoute("/roadmap")({ component: Roadmap });
