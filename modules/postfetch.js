export async function postfetch(url, message, fetchOptions = {}) {
  const response = await fetch(url, {
    ...fetchOptions,
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...fetchOptions.headers,
    },
    body: JSON.stringify({ message }),
  });

  if (!response.ok) {
    throw new Error(`POST ${url} failed with status ${response.status}`);
  }

  return response.json();
}
