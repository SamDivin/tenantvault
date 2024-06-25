import { createService } from "./service.js";
import express from "express";
const service = await createService();
const host = express();
host.get("/", (_req, res) => res.redirect("/apps/tenantvault/"));
host.use("/apps/tenantvault", service.app);
