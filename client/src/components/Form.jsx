import { useState } from "react";
import { act } from "../services/api";
import { validate } from "../utils/validation";
import toast from "react-hot-toast";
export default function Form({
  children,
  url,
  method = "post",
  multipart = false,
  done,
  label = "Save changes",
}) {
  const [busy, set] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      error = validate(form);
    if (error) return toast.error(error);
    const data = new FormData(form);
    for (const [key, value] of data)
      if (value instanceof File && !value.name) data.delete(key);
    set(true);
    const result = await act(
      url,
      method,
      multipart ? data : Object.fromEntries(data),
      label + " · Success",
    );
    set(false);
    if (result) {
      if (result.warning) toast(result.warning);
      done?.(result, form);
    }
  }
  return (
    <form className="panel form" onSubmit={submit}>
      {children}
      <button className="primary" disabled={busy}>
        {busy ? "Please wait…" : label}
      </button>
    </form>
  );
}
