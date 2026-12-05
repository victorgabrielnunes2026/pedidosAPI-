import { Router } from "express";
import * as controller from "../controllers/order-controller.js";
const router = Router();
router.get("/", controller.list);
router.post("/", controller.create);
router.get("/:id", controller.find);
router.patch("/:id/status", controller.updateStatus);
export default router;
