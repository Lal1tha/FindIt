import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
export default function Password({
  name = "password",
  label = "Password",
  strong = true,
}) {
  const [visible, set] = useState(false);
  return (
    <label>
      {label}
      <span className="relative block">
        <input
          className="!pr-12"
          required
          type={visible ? "text" : "password"}
          name={name}
          minLength={strong ? 8 : 1}
          pattern={strong ? "(?=.*[a-zA-Z])(?=.*[0-9]).{8,}" : undefined}
          title="At least 8 characters with letters and digits"
        />
        <button
          type="button"
          className="absolute right-3 top-3"
          aria-label="Toggle password visibility"
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </span>
    </label>
  );
}
