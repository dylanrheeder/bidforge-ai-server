import http from "http";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const PORT = Number(process.env.PORT || 10000);
const API_KEY = process.env.OPENAI_API_KEY;

if (!API_KEY) {
  console.error("Missing OPENAI_API_KEY");
  process.exit(1);
}

const openai = new OpenAI({ apiKey: API_KEY });

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function sendJson(res, status, obj) {
  Object.entries(corsHeaders).forEach(([k, v]) => res.setHeader(k, v));
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", chunk => {
      body += chunk;

      if (body.length > 1_000_000) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });

    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {

  Object.entries(corsHeaders).forEach(([k, v]) => res.setHeader(k, v));

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.url === "/health") {
    return sendJson(res, 200, { ok: true });
  }

  if (req.url === "/generate" && req.method === "POST") {

    try {

      const raw = await readBody(req);
      const data = JSON.parse(raw || "{}");

      const prompt =
        String(data.promptTemplate || "").trim() ||
        `Write a short Freelancer proposal.

Title: ${data.title || ""}
Description: ${data.description || ""}`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content:
              "You write high-converting Freelancer proposals. Sound human and confident. No fluff."
          },
          {
            role: "user",
            content: prompt
          }
        ]
      });

      const proposal = completion.choices?.[0]?.message?.content?.trim();

      return sendJson(res, 200, { proposal });

    } catch (err) {

      return sendJson(res, 500, {
        error: err.message
      });

    }

  }

  return sendJson(res, 404, { error: "Not found" });

});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`BidForge AI server running on port ${PORT}`);
});