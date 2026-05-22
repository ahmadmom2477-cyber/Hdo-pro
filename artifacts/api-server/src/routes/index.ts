import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import companiesRouter from "./companies";
import employeesRouter from "./employees";
import documentsRouter from "./documents";
import servicesRouter from "./services";
import invoicesRouter from "./invoices";
import dashboardRouter from "./dashboard";
import storageRouter from "./storage";
import walletRouter from "./wallet";
import invoicePdfRouter from "./invoice-pdf";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(storageRouter);
router.use(companiesRouter);
router.use(walletRouter);
router.use(employeesRouter);
router.use(documentsRouter);
router.use(servicesRouter);
router.use(invoicesRouter);
router.use(invoicePdfRouter);
router.use(dashboardRouter);

export default router;
