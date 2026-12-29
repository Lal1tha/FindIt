export const respond = (handler, status) => async (req, res) => {
  const data = await handler(req, res);
  if (!res.headersSent)
    res
      .status(status)
      .json({ success: true, message: "Success", data: data ?? null });
};
