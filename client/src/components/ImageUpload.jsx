import { useState, useEffect } from "react";
import toast from "react-hot-toast";
export default function ImageUpload({
  name = "image",
  label = "Item photograph",
  required = false,
}) {
  const [file, set] = useState(null);
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file);
    },
    [file],
  );
  return (
    <label>
      {label}
      <input
        type="file"
        required={required}
        name={name}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files[0];
          set(null);
          if (!f) return;
          if (
            f.size > 5242880 ||
            !["image/png", "image/jpeg", "image/webp"].includes(f.type)
          ) {
            toast.error("Select a JPEG, PNG or WebP up to 5 MB");
            e.target.value = "";
            return;
          }
          set(URL.createObjectURL(f));
        }}
      />
      <small>JPEG, PNG or WebP · 5 MB maximum</small>
      {file && (
        <img
          className="max-h-48 rounded-xl"
          src={file}
          alt="Selected preview"
        />
      )}
    </label>
  );
}
