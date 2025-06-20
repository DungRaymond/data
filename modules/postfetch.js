// postfetch.js
export async function postfetch(url, message) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message })
    });

    if (!response.ok) {
      throw new Error("Failed to fetch result data");
    }

    const data = await response.json();
    return data;  // Return the response data
  } catch (error) {
    console.error("Fetch error:", error);
    throw error;  // Re-throw the error to be handled by the caller
  }
}
