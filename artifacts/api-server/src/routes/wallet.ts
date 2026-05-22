import { Router } from "express";
import { db, companiesTable, walletTransactionsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";

const router = Router();

router.get("/companies/:id/wallet/transactions", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const company = await db.select({ id: companiesTable.id }).from(companiesTable).where(eq(companiesTable.id, id)).limit(1);
  if (!company.length) return res.status(404).json({ error: "Not found" });

  const transactions = await db
    .select()
    .from(walletTransactionsTable)
    .where(eq(walletTransactionsTable.companyId, id))
    .orderBy(desc(walletTransactionsTable.createdAt));

  return res.json(transactions.map(t => ({
    id: t.id,
    companyId: t.companyId,
    type: t.type,
    amount: parseFloat(t.amount),
    description: t.description ?? null,
    referenceId: t.referenceId ?? null,
    referenceType: t.referenceType ?? null,
    createdAt: t.createdAt.toISOString(),
  })));
});

router.post("/companies/:id/wallet/deposit", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const amount = parseFloat(req.body?.amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: "Invalid amount" });
  const description: string | undefined = req.body?.description;

  const company = await db.select({ id: companiesTable.id }).from(companiesTable).where(eq(companiesTable.id, id)).limit(1);
  if (!company.length) return res.status(404).json({ error: "Not found" });

  const [txn] = await db.insert(walletTransactionsTable).values({
    companyId: id,
    type: "deposit",
    amount: String(amount),
    description: description ?? `Deposit — AED ${amount.toLocaleString()}`,
  }).returning();

  await db.update(companiesTable)
    .set({ walletBalance: sql`${companiesTable.walletBalance} + ${String(amount)}` })
    .where(eq(companiesTable.id, id));

  return res.status(201).json({
    id: txn.id,
    companyId: txn.companyId,
    type: txn.type,
    amount: parseFloat(txn.amount),
    description: txn.description ?? null,
    referenceId: txn.referenceId ?? null,
    referenceType: txn.referenceType ?? null,
    createdAt: txn.createdAt.toISOString(),
  });
});

export default router;
