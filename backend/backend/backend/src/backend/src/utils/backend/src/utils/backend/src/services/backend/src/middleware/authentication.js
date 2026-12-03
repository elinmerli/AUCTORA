
import { verifySupabaseToken } from "../services/supabase.js";

export async function authentication(c, next) {
  const authorization = c.req.header("Authorization") || "";
  const cookie = c.req.header("Cookie") || "";

  let token = "";

  if (authorization.startsWith("Bearer ")) {
    token = authorization.slice(7).trim();
  } else {
    const match = cookie.match(/(?:^|;\s*)auctora_access=([^;]+)/);
    if (match) token = decodeURIComponent(match[1]);
  }

  if (!token) {
    return c.json({
      success: false,
      error: "Authentication required.",
      code: "UNAUTHORIZED"
    }, 401);
  }

  const config = c.get("config");
  const user = await verifySupabaseToken(config, token);

  if (!user?.id) {
    return c.json({
      success: false,
      error: "Your session is invalid or expired.",
      code: "INVALID_SESSION"
    }, 401);
  }

  c.set("user", user);
  c.set("accessToken", token);

  await next();
}
