import { useRouter } from "next/router";
import { useEffect } from "react";

export async function getServerSideProps() {
  const res = await fetch(`${process.env.basepath}api/getrawlog`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "power" }),
  });
  const data = await res.json();
  const last = data.length;

  return {
    redirect: {
      destination: `/power/0-${Math.max(0, last - 18)}-${last}`,
      permanent: false,
    },
  };
}

export default function PowerRedirect({ destination = "/power/0-0-0" }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(destination);
  }, [destination, router]);

  return <p>Redirecting to Power...</p>;
}
