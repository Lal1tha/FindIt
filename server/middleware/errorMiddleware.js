export default function errors(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.publicStatus,
    message = error.message;
  if (error.code === "ER_DUP_ENTRY") {
    status = 409;
    message = "This entry already exists";
  }
  if (error.code === "LIMIT_FILE_SIZE" || error.type === "entity.too.large") {
    status = 413;
    message = "Request too large. Images must be under 5 MB.";
  }
  if (
    !status &&
    (error.name === "MulterError" || error.type === "entity.parse.failed")
  ) {
    status = 400;
    message = "Invalid request body";
  }
  if (!status) {
    console.error(error.code || error.name);
    message = "Service unavailable. Please try again.";
  }
  res.status(status || 500).json({ success: false, message, data: null });
}
