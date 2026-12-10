import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createMediaGuiHandler } from "./media/gui.ts";

const port = Number(process.env.MEDIA_GUI_PORT ?? 5199);
const server = createServer(createMediaGuiHandler({ root: process.cwd() }));

server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${port}/`;
  console.log(`media upload GUI: ${url}`);
  console.log("Ctrl+C で終了");
  spawn("open", [url], { stdio: "ignore" }).on("error", () => undefined);
});
