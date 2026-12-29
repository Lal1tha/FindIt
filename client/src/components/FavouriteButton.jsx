import { useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";
import { act } from "../services/api";
import { useAuth } from "../context/AuthContext";
export default function FavouriteButton({ item }) {
  const { user } = useAuth(),
    nav = useNavigate();
  return (
    <button
      title={item.saved ? "Remove favourite" : "Save favourite"}
      aria-pressed={!!item.saved}
      onClick={() =>
        user
          ? act(
              "/favourites/" + item.item_id,
              item.saved ? "delete" : "post",
              {},
              item.saved ? "Removed" : "Saved",
            )
          : nav("/login")
      }
    >
      <Heart size={19} fill={item.saved ? "#fb7185" : "none"} />
    </button>
  );
}
