import { Link } from "react-router-dom";
import { Share2 } from "lucide-react";
import toast from "react-hot-toast";
export default function ShareButton({ item }) {
  async function share() {
    const url = location.origin + "/items/" + item.item_id;
    try {
      if (navigator.share)
        return await navigator.share({ title: item.item_name, url });
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch (e) {
      if (e.name !== "AbortError")
        toast.error("Could not share. Copy the address from the detail page.");
    }
  }
  return (
    <button title="Share report" onClick={share}>
      <Share2 size={18} />
    </button>
  );
}
