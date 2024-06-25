import { createService } from "./service.js";
import express from "express";
const service = await createService();
const host = express();
host.get("/", (_req, res) => res.redirect("/apps/tenantvault/"));
host.use("/apps/tenantvault", service.app);
const server = host.listen(Number(process.env.PORT ?? 4030), "0.0.0.0", () =>
  console.log("tenantvault listening"),
);
process.once("SIGTERM", () => {
  server.close();
  void service.dispose();
});
