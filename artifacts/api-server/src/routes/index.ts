import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import alertsRouter from "./alerts";
import disastersRouter from "./disasters";
import statsRouter from "./stats";
import notificationsRouter from "./notifications";
import auditRouter from "./audit";
import bulkRouter from "./bulk";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(alertsRouter);
router.use(disastersRouter);
router.use(statsRouter);
router.use(notificationsRouter);
router.use(auditRouter);
router.use(bulkRouter);

export default router;
