import fs from "fs";
import path from "path";
import { useRouter } from "next/router";
import { useEffect } from "react";
import dataLength from "../../json/dataLength.json";

function readDrawCount(fileName, fallback) {
  try {
    const filePath = path.join(process.cwd(), "json", fileName);
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(data) ? data.length : fallback;
  } catch {
    return fallback;
  }
}

export async function getServerSideProps() {
  const last = readDrawCount("reverb.55.json", dataLength.power || 0);

  return {
    redirect: {
      destination: `/graph/power/0-${Math.max(0, last - 18)}-${last}`,
      permanent: false,
    },
  };
}

export default function PowerRedirect({ destination = "/graph/power/0-0-0" }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(destination);
  }, [destination, router]);

  return <p>Redirecting to Power...</p>;
}
