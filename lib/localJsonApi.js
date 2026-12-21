import fs from "fs";
import path from "path";

const jsonCache = new Map();

export const LOCAL_JSON_FILE_MAPS = {
  getavgsum: {
    mega: "sumAvg45.json",
    power: "sumAvg55.json",
    super: "sumAvg.super.json",
    lotto: "sumAvg35.json",
  },
  getcountlog: {
    mega: "data45.json",
    power: "data55.json",
    super: "data.super.json",
    lotto: "data35.json",
  },
  getduo: {
    mega: "modeList45.json",
    power: "modeList55.json",
    super: "modeList.super.json",
    lotto: "modeList35.json",
  },
  getfullsumlist: {
    mega: "sumList.45.json",
    power: "sumList.55.json",
    super: "sumList.super.json",
    lotto: "sumList.35.json",
  },
  getonlysum: {
    mega: "sumonly45.json",
    power: "sumonly55.json",
    super: "sumonly.super.json",
    lotto: "sumonly35.json",
  },
  getrawlog: {
    mega: "reverb.45.json",
    power: "reverb.55.json",
    super: "reverb.55.json",
    lotto: "reverb.35.json",
  },
  getsumbreakdown: {
    mega: "sumbreakdown45.json",
    power: "sumbreakdown55.json",
    super: "sumbreakdown.super.json",
    lotto: "sumbreakdown35.json",
  },
};

/**
 * Read and parse a JSON file under `process.cwd()/json` with mtime+size caching.
 */
export function readLocalJsonCached(fileName) {
  const fullPath = path.join(process.cwd(), "json", fileName);
  const stat = fs.statSync(fullPath);
  const signature = `${stat.mtimeMs}:${stat.size}`;
  const cached = jsonCache.get(fileName);

  if (cached && cached.signature === signature) {
    return cached.data;
  }

  const data = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  jsonCache.set(fileName, { signature, data });
  return data;
}

/**
 * Read cached local JSON for a `(operation, message)` pair used by Legacy SSR and APIs.
 */
export function readGameJson(operation, message) {
  const fileMap = Object.prototype.hasOwnProperty.call(LOCAL_JSON_FILE_MAPS, operation)
    ? LOCAL_JSON_FILE_MAPS[operation]
    : null;
  const fileName =
    fileMap && Object.prototype.hasOwnProperty.call(fileMap, message)
      ? fileMap[message]
      : null;

  if (!fileName) {
    const error = new Error(`Invalid operation/message: ${operation}/${message}`);
    error.statusCode = 400;
    throw error;
  }

  return readLocalJsonCached(fileName);
}

function parseRequestBody(body) {
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body && typeof body === "object" ? body : {};
}

/**
 * Create a POST JSON API handler that maps `req.body.message` to a cached file under `json/`.
 */
export function createMessageJsonHandler(fileMap) {
  return async function handler(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Method Not Allowed" });
    }

    try {
      const { message } = parseRequestBody(req.body);
      const fileName = Object.prototype.hasOwnProperty.call(fileMap, message)
        ? fileMap[message]
        : null;

      if (!fileName) {
        return res.status(400).json({ error: "Invalid message value" });
      }

      const jsonData = readLocalJsonCached(fileName);
      res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
      return res.status(200).json(jsonData);
    } catch (error) {
      console.error("Local JSON API error:", error);
      return res.status(500).json({ error: "Internal Server Error" });
    }
  };
}
