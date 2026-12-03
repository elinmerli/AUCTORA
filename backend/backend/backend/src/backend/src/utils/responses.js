
export function success(c, data = {}, status = 200) {
  return c.json({
    success: true,
    ...data
  }, status);
}

export function failure(c, message, status = 400, code = "REQUEST_ERROR") {
  return c.json({
    success: false,
    error: message,
    code
  }, status);
}

export function notFound(c) {
  return failure(c, "Resource not found.", 404, "NOT_FOUND");
}

export function unauthorized(c) {
  return failure(c, "Authentication required.", 401, "UNAUTHORIZED");
}

export function forbidden(c) {
  return failure(c, "You do not have permission to perform this action.", 403, "FORBIDDEN");
}
