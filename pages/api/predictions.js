import fs from "fs";
import path from "path";

let cachedSignature = null;
let cachedPayload = null;

/**
 * GET /api/predictions — returns `json/predictions.json` with mtime+size caching.
 */
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const filePath = path.join(process.cwd(), "json", "predictions.json");
    const stat = fs.statSync(filePath);
    const signature = `${stat.mtimeMs}:${stat.size}`;

    if (cachedSignature !== signature || !cachedPayload) {
      cachedPayload = JSON.parse(fs.readFileSync(filePath, "utf8"));
      cachedSignature = signature;
    }

    res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res.status(200).json(cachedPayload);
  } catch (error) {
    console.error("Predictions API error:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
}
