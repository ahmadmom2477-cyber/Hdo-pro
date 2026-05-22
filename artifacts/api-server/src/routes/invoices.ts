import { Router } from "express";
import { db, invoicesTable, companiesTable, employeesTable, walletTransactionsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { CreateInvoiceBody, UpdateInvoiceBody, ListInvoicesQueryParams } from "@workspace/api-zod";

const router = Router();

async function getNextInvoiceNumber(): Promise<string> {
  const rows = await db.select({ n: invoicesTable.invoiceNumber }).from(invoicesTable);
  let max = 0;
  for (const r of rows) {
    const num = parseInt((r.n ?? "").replace(/^INV-0*/, "") || "0");
    if (num > max) max = num;
  }
  const next = max + 1;
  return `INV-${String(next).padStart(7, "0")}`;
}

function calcStatus(paid: number, total: number): string {
  if (paid >= total) return "paid";
  if (paid > 0) return "partial";
  return "pending";
}

async function fetchInvoice(id: number) {
  const rows = await db
    .select({
      inv: invoicesTable,
      companyName: companiesTable.name,
      empFirst: employeesTable.firstName,
      empLast: employeesTable.lastName,
    })
    .from(invoicesTable)
    .leftJoin(companiesTable, eq(invoicesTable.companyId, companiesTable.id))
    .leftJoin(employeesTable, eq(invoicesTable.employeeId, employeesTable.id))
    .where(eq(invoicesTable.id, id))
    .limit(1);
  if (!rows.length) return null;
  return formatRow(rows[0]);
}

function formatRow(r: { inv: typeof invoicesTable.$inferSelect; companyName: string | null; empFirst: string | null; empLast: string | null }) {
  const total = parseFloat(r.inv.totalAmount);
  const paid = parseFloat(String(r.inv.paidAmount));
  return {
    id: r.inv.id,
    companyId: r.inv.companyId ?? null,
    companyName: r.companyName ?? null,
    employeeId: r.inv.employeeId ?? null,
    employeeName: r.empFirst && r.empLast ? `${r.empFirst} ${r.empLast}` : null,
    invoiceNumber: r.inv.invoiceNumber,
    totalAmount: total,
    paidAmount: paid,
    outstandingAmount: Math.max(0, total - paid),
    status: r.inv.status as "pending" | "partial" | "paid",
    issueDate: r.inv.issueDate,
    dueDate: r.inv.dueDate ?? null,
    notes: r.inv.notes ?? null,
    items: (r.inv.items as unknown[]) ?? [],
    createdAt: r.inv.createdAt.toISOString(),
  };
}

router.get("/invoices", async (req, res) => {
  const query = ListInvoicesQueryParams.safeParse(req.query);
  const { companyId, status } = query.success ? query.data : {};
  const employeeId = req.query.employeeId ? parseInt(req.query.employeeId as string) : undefined;

  const rows = await db
    .select({
      inv: invoicesTable,
      companyName: companiesTable.name,
      empFirst: employeesTable.firstName,
      empLast: employeesTable.lastName,
    })
    .from(invoicesTable)
    .leftJoin(companiesTable, eq(invoicesTable.companyId, companiesTable.id))
    .leftJoin(employeesTable, eq(invoicesTable.employeeId, employeesTable.id))
    .where(
      companyId ? eq(invoicesTable.companyId, companyId) :
      employeeId ? eq(invoicesTable.employeeId, employeeId) :
      undefined
    );

  let result = rows.map(formatRow);
  if (status) result = result.filter(i => i.status === status);
  return res.json(result);
});

router.post("/invoices", async (req, res) => {
  const parsed = CreateInvoiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.format() });

  const invoiceNumber = await getNextInvoiceNumber();
  const totalAmount = String(parsed.data.totalAmount);
  const paidAmount = String(parsed.data.paidAmount ?? 0);
  const status = calcStatus(parseFloat(paidAmount), parseFloat(totalAmount));

  const [inv] = await db
    .insert(invoicesTable)
    .values({
      companyId: parsed.data.companyId,
      employeeId: parsed.data.employeeId,
      invoiceNumber,
      totalAmount,
      paidAmount,
      status,
      issueDate: parsed.data.issueDate,
      dueDate: parsed.data.dueDate,
      notes: parsed.data.notes,
      items: (parsed.data.items ?? []) as object[],
    })
    .returning();

  if (parsed.data.companyId) {
    const amount = parseFloat(totalAmount);
    await db.insert(walletTransactionsTable).values({
      companyId: parsed.data.companyId,
      type: "deduction",
      amount: totalAmount,
      description: `Invoice ${invoiceNumber}`,
      referenceId: inv.id,
      referenceType: "invoice",
    });
    await db.update(companiesTable)
      .set({ walletBalance: sql`${companiesTable.walletBalance} - ${String(amount)}` })
      .where(eq(companiesTable.id, parsed.data.companyId));
  }

  const result = await fetchInvoice(inv.id);
  return res.status(201).json(result);
});

router.get("/invoices/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  const result = await fetchInvoice(id);
  if (!result) return res.status(404).json({ error: "Not found" });
  return res.json(result);
});

router.patch("/invoices/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateInvoiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const updateData: Record<string, unknown> = {};
  if (parsed.data.totalAmount !== undefined) updateData.totalAmount = String(parsed.data.totalAmount);
  if (parsed.data.paidAmount !== undefined) updateData.paidAmount = String(parsed.data.paidAmount);
  if (parsed.data.status !== undefined) updateData.status = parsed.data.status;
  if (parsed.data.dueDate !== undefined) updateData.dueDate = parsed.data.dueDate;
  if (parsed.data.notes !== undefined) updateData.notes = parsed.data.notes;
  if (parsed.data.items !== undefined) updateData.items = parsed.data.items;

  if (parsed.data.paidAmount !== undefined && !parsed.data.status) {
    const cur = await db.select({ t: invoicesTable.totalAmount }).from(invoicesTable).where(eq(invoicesTable.id, id)).limit(1);
    const total = parsed.data.totalAmount ?? parseFloat(cur[0]?.t ?? "0");
    updateData.status = calcStatus(parsed.data.paidAmount, total);
  }

  const [updated] = await db.update(invoicesTable).set(updateData).where(eq(invoicesTable.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "Not found" });

  if (parsed.data.totalAmount !== undefined && updated.companyId) {
    const oldInv = await db.select({ total: invoicesTable.totalAmount }).from(invoicesTable).where(eq(invoicesTable.id, id)).limit(1);
    const oldTotal = parseFloat(oldInv[0]?.total ?? "0");
    const newTotal = parsed.data.totalAmount;
    const diff = newTotal - oldTotal;
    if (diff !== 0) {
      await db.update(companiesTable)
        .set({ walletBalance: sql`${companiesTable.walletBalance} - ${String(diff)}` })
        .where(eq(companiesTable.id, updated.companyId));
    }
  }

  const result = await fetchInvoice(updated.id);
  return res.json(result);
});

router.delete("/invoices/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const [inv] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id)).limit(1);
  if (inv?.companyId) {
    const amount = parseFloat(inv.totalAmount);
    await db.update(companiesTable)
      .set({ walletBalance: sql`${companiesTable.walletBalance} + ${String(amount)}` })
      .where(eq(companiesTable.id, inv.companyId));
    await db.delete(walletTransactionsTable)
      .where(eq(walletTransactionsTable.referenceId, id));
  }

  await db.delete(invoicesTable).where(eq(invoicesTable.id, id));
  return res.status(204).send();
});

export default router;
