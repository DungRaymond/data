import { readLocalJsonCached } from "../../lib/localJsonApi";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const jsonData = readLocalJsonCached("dataLength.json");
    res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res.status(200).json(jsonData);
  } catch (error) {
    console.error("Local JSON API error (gameName):", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
}
