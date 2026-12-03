
import { Hono } from "hono";
import { setCookie, deleteCookie } from "hono/cookie";
import { validateEmail, validateString } from "../utils/validation.js";

const route = new Hono();

function cookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "None",
    path: "/",
    maxAge: 60 * 60
  };
}

async function authRequest(config, endpoint, body) {
  const response = await fetch(`${config.supabaseUrl}/auth/v1/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: config.supabaseAnonKey
    },
    body: JSON.stringify(body)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.msg || data?.message || data?.error_description || "Authentication failed.");
  }

  return data;
}

route.post("/register", async c => {
  try {
    const config = c.get("config");
    const body = await c.req.json();

    const name = validateString(body.name, { max: 80 });
    const email = validateEmail(body.email);
    const password = validateString(body.password, { min: 8, max: 200 });

    const result = await authRequest(config, "signup", {
      email,
      password,
      data: { name }
    });

    if (result.access_token) {
      setCookie(c, "auctora_access", result.access_token, cookieOptions());
    }

    return c.json({
      success: true,
      message: result.access_token
        ? "Account created."
        : "Check your email to confirm your account.",
      user: result.user ? {
        id: result.user.id,
        email: result.user.email,
        name
      } : null
    }, 201);
  } catch (error) {
    return c.json({
      success: false,
      error: error.message,
      code: "REGISTRATION_FAILED"
    }, 400);
  }
});

route.post("/login", async c => {
  try {
    const config = c.get("config");
    const body = await c.req.json();

    const email = validateEmail(body.email);
    const password = validateString(body.password, { min: 1, max: 200 });

    const result = await authRequest(config, "token?grant_type=password", {
      email,
      password
    });

    if (!result.access_token) {
      throw new Error("The authentication provider did not return a session.");
    }

    setCookie(c, "auctora_access", result.access_token, cookieOptions());

    return c.json({
      success: true,
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.user_metadata?.name || ""
      }
    });
  } catch (error) {
    return c.json({
      success: false,
      error: error.message,
      code: "LOGIN_FAILED"
    }, 401);
  }
});

route.post("/logout", c => {
  deleteCookie(c, "auctora_access", {
    path: "/",
    secure: true,
    sameSite: "None"
  });

  return c.json({ success: true, message: "Signed out." });
});

route.get("/session", c => {
  const user = c.get("user");

  return c.json({
    success: true,
    user: user ? {
      id: user.id,
      email: user.email,
      name: user.user_metadata?.name || ""
    } : null
  });
});

route.post("/password-reset", async c => {
  try {
    const config = c.get("config");
    const body = await c.req.json();
    const email = validateEmail(body.email);

    const response = await fetch(
      `${config.supabaseUrl}/auth/v1/recover`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: config.supabaseAnonKey
        },
        body: JSON.stringify({ email })
      }
    );

    if (!response.ok) {
      throw new Error("Unable to request password reset.");
    }

    return c.json({
      success: true,
      message: "If the account exists, reset instructions will be sent."
    });
  } catch {
    return c.json({
      success: false,
      error: "Unable to request password reset.",
      code: "PASSWORD_RESET_FAILED"
    }, 400);
  }
});

export default route;
