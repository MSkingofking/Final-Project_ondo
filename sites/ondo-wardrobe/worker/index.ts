import handler from "vinext/server/fetch-handler";
import { ondoApi } from "./ondo-api.js";
import ondoHtml from "./ondo.html?raw";

export default {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    const {pathname} = new URL(request.url);
    if (pathname.startsWith("/api/")) return ondoApi(request, env);
    if ((pathname === "/" || pathname === "/index.html") && ["GET","HEAD"].includes(request.method)) {
      return new Response(request.method==="HEAD"?null:ondoHtml,{headers:{"Content-Type":"text/html; charset=utf-8","X-Content-Type-Options":"nosniff"}});
    }
    return handler.fetch(request, env, ctx);
  },
};
