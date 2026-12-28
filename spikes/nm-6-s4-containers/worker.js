import { DurableObject } from "cloudflare:workers";

export class Api extends DurableObject {
  async fetch(request) {
    const container = this.ctx.container;
    const { pathname } = new URL(request.url);
    if (pathname === "/destroy") {
      if (container.running) await container.destroy();
      return new Response("ok");
    }
    if (!container.running) {
      container.start({ image: container.images?.api, instance: "basic", enableInternet: true });
      await container.setInactivityTimeout(10 * 60 * 1000); // quên dọn thì container tự ngủ sau 10 phút
    }
    const port = container.getTcpPort(8080);
    for (let i = 0; ; i++) {
      try {
        await port.fetch("http://container/ready");
        break;
      } catch (e) {
        if (i > 150) throw e;
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    return port.fetch(new Request(`http://container${pathname}`, request));
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    // Không có khóa thì không ai bật được container bằng tiền của chủ dự án
    if (!env.TOKEN || url.searchParams.get("token") !== env.TOKEN) return new Response("Không có quyền", { status: 403 });
    const id = env.API.idFromName(url.searchParams.get("object") ?? "main");
    return env.API.get(id, { locationHint: "apac-se" }).fetch(request);
  },
};
