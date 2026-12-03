
import { Hono } from "hono";
import { supabaseRequest } from "../services/supabase.js";
import { safeId } from "../utils/validation.js";

const route = new Hono();

route.get("/", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");

    const memories = await supabaseRequest(
      config,
      `memories?user_id=eq.${encodeURIComponent(user.id)}&select=id,content,created_at&order=created_at.desc`
    );

    return c.json({ success: true, memories });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 500);
  }
});

route.delete("/:id", async c => {
  try {
    const user = c.get("user");
    const config = c.get("config");
    const id = safeId(c.req.param("id"));

    await supabaseRequest(
      config,
      `memories?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`,
      { method: "DELETE" }
    );

    return c.json({ success: true });
  } catch (error) {
    return c.json({ success: false, error: error.message }, 400);
  }
});

export default route;
