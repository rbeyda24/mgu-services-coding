import { useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

/** iOS-style back button: goes back in history, or to `fallback` when opened directly. */
export function BackLink({ label, fallback }: { label: string; fallback: string }) {
  const router = useRouter();
  return (
    <button
      onClick={() => {
        if (window.history.length > 1 && router.history.canGoBack()) router.history.back();
        else void router.navigate({ to: fallback });
      }}
      className="flex items-center text-[16px] text-primary active:opacity-60"
    >
      <ChevronLeft className="h-6 w-6" />
      {label}
    </button>
  );
}
