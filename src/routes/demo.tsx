import { createFileRoute } from "@tanstack/react-router";
import { Board } from "@/components/board/Board";
import { useEffect } from "react";
export const Route = createFileRoute("/demo")({ component: Demo });
function Demo() {
  useEffect(() => {
    document.title = "Vellum — Interactive demo";
  }, []);
  return <Board />;
}
