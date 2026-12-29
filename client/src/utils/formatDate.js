export const formatDate = (value) =>
  new Date(
    value.replace(" ", "T") + (value.length > 10 ? "Z" : "T00:00:00"),
  ).toLocaleString("en-IN", {
    dateStyle: "medium",
    ...(value.length > 10 ? { timeStyle: "short" } : {}),
  });
