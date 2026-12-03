
import { Hono } from "hono";
import { supabaseRequest } from "../services/supabase.js";
import { validateString } from "../utils/validation.js";

const route = new Hono();

route.get("/", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");

    const workflows = await supabaseRequest(
      config,
      `workflows?user_id=eq.${encodeURIComponent(user.id)}&select=*&order=created_at.desc`
    );

    return c.json({ success: true, workflows });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

route.post("/", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");
    const body = await c.req.json();

    const name = validateString(body.name, { max: 100 });
    const description = validateString(body.description || "", {
      required: false,
      max: 2000
    });

    const result = await supabaseRequest(config, "workflows", {
      method: "POST",
      body: [{
        user_id: user.id,
        name,
        description,
        status: "draft"
      }]
    });

    return c.json({ success: true, workflow: result?.[0] || null }, 201);
  } catch (error) {
    return c.json({ success: false, error: error.message }, 400);
  }
});

export default route;
