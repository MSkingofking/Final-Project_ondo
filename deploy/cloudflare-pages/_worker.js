const ondoOrigin = "https://ondo-wardrobe.fullbugle64.chatgpt.site";

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const upstream = new URL(ondoOrigin);
    upstream.pathname = incoming.pathname;
    upstream.search = incoming.search;
    const headers = new Headers();
    for (const name of ["Accept", "Content-Type", "If-None-Match", "If-Modified-Since", "Range"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const session = request.headers.get("Cookie")?.match(/(?:^|;\s*)(ondo_site_session=[a-f0-9]{64})(?:;|$)/);
    if (session) headers.set("Cookie", session[1]);
    const origin = request.headers.get("Origin");
    const readOnly = request.method === "GET" || request.method === "HEAD";
    if (!readOnly && origin !== incoming.origin) {
      return new Response("Forbidden", { status: 403 });
    }
    if (origin === incoming.origin) headers.set("Origin", ondoOrigin);

    const response = await fetch(upstream, {
      method: request.method,
      headers,
      body: readOnly ? undefined : request.body,
      redirect: "manual",
    });
    const responseHeaders = new Headers(response.headers);
    const location = responseHeaders.get("Location");
    if (location) {
      const target = new URL(location, upstream);
      if (target.origin === ondoOrigin) {
        responseHeaders.set("Location", incoming.origin + target.pathname + target.search + target.hash);
      }
    }
    return new Response(response.body, { status: response.status, headers: responseHeaders });
  },
};
