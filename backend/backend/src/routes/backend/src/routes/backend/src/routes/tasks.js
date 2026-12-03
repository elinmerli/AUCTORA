
import { Hono } from "hono";
import { supabaseRequest } from "../services/supabase.js";
import { validateString, safeId } from "../utils/validation.js";

const route = new Hono();

route.get("/", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");

    const tasks = await supabaseRequest(
      config,
      `tasks?user_id=eq.${encodeURIComponent(user.id)}&select=*&order=created_at.desc`
    );

    return c.json({ success: true, tasks });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

route.post("/", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");
    const body = await c.req.json();

    const title = validateString(body.text || body.title, { max: 160 });

    const tasks = await supabaseRequest(config, "tasks", {
      method: "POST",
      body: [{
        user_id: user.id,
        title,
        completed: false
      }]
    });

    return c.json({ success: true, task: tasks?.[0] || null }, 201);
  } catch (error) {
    return c.json({ success: false, error: error.message }, 400);
  }
});

route.patch("/:id", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");
    const id = safeId(c.req.param("id"));
    const body = await c.req.json();

    const changes = {};

    if (typeof body.completed === "boolean") {
      changes.completed = body.completed;
    }

    if (typeof body.title === "string") {
      changes.title = validateString(body.title, { max: 160 });
    }

    if (!Object.keys(changes).length) {
      return c.json({ success: false, error: "No valid changes supplied." }, 400);
    }

    const result = await supabaseRequest(
      config,
      `tasks?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`,
      {
        method: "PATCH",
        body: changes
      }
    );

    return c.json({ success: true, task: result?.[0] || null });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 400);
  }
});

route.delete("/:id", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");
    const id = safeId(c.req.param("id"));

    await supabaseRequest(
      config,
      `tasks?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`,
      { method: "DELETE" }
    );

    return c.json({ success: true });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 400);
  }
});

export default route;
