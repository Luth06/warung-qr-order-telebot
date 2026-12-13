import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { WarungOrderApp } from "@/components/warung-order-app";

export default function OrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-zinc-50">
          <Loader2 className="w-6 h-6 animate-spin text-red-600" />
        </div>
      }
    >
      <WarungOrderApp />
    </Suspense>
  );
}
