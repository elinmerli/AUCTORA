
import { Hono } from "hono";
import { askClaude } from "../services/claude.js";
import { validateString } from "../utils/validation.js";

const route = new Hono();

const agentPrompts = {
  research: "You are the AUCTORA Research Agent. Organize research carefully. Distinguish facts from assumptions.",
  productivity: "You are the AUCTORA Productivity Agent. Help organize priorities and create practical plans.",
  business: "You are the AUCTORA Business Analyst. Analyze business concepts, risks, assumptions, and opportunities."
};

route.post("/run", async c => {
  try {
    const config = c.get("config");
    const body = await c.req.json();

    const agent = validateString(body.agent, { max: 50 });
    const task = validateString(body.task, { max: 12000 });

    if (!Object.hasOwn(agentPrompts, agent)) {
      return c.json({
        success: false,
        error: "Unknown agent.",
        code: "UNKNOWN_AGENT"
      }, 400);
    }

    const answer = await askClaude(config, [
      { role: "user", content: task }
    ], {
      system: agentPrompts[agent]
    });

    return c.json({
      success: true,
      agent,
      result: answer
    });
  } catch (error) {
    return c.json({
      success: false,
      error: error.message,
      code: "AGENT_FAILED"
    }, 502);
  }
});

export default route;
