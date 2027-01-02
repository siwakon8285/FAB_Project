// Server-side adapter. Never forward browser headers, URLs or the upstream body.
export async function checkApi(port = process.env.FAB_API_PORT ?? "8080", request = fetch) {
  if (!/^[0-9]{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    return false;
  }
  try {
    const response = await request("http://127.0.0.1:" + Number(port) + "/api/v1/health", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (response.status !== 200 ||
        response.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
      await response.body?.cancel();
      return false;
    }

    const data = await response.json();
    return data?.code === "OK" && data.message === "API is running" &&
      typeof data.request_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.request_id) &&
      Object.keys(data).length === 3;
  } catch {
    return false;
  }
}
