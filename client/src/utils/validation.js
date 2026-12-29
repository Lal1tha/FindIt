export function validate(form) {
  const fields = Object.fromEntries(new FormData(form));
  if ("confirmPassword" in fields && fields.password !== fields.confirmPassword)
    return "Passwords differ";
  if (fields.password && new TextEncoder().encode(fields.password).length > 72)
    return "Password exceeds 72 bytes";
  if (
    Object.values(fields).some(
      (v) => typeof v === "string" && v.length && !v.trim(),
    )
  )
    return "Remove blank values";
}
