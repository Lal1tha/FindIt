import { LoaderCircle } from "lucide-react";
export default function LoadingSpinner() {
  return (
    <div className="py-10 flex gap-3" role="status">
      <LoaderCircle className="animate-spin" />
      Loading…
    </div>
  );
}
