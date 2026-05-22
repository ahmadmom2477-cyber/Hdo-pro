import { Router } from "express";
import { db, companiesTable, employeesTable, documentsTable, invoicesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

function getDocStatus(expiryDate: string) {
  const now = new Date();
  const expiry = new Date(expiryDate);
  const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return { diffDays, expired: diffDays < 0 };
}

router.get("/dashboard/stats", async (_req, res) => {
  const [{ total: totalCompanies }] = await db.select({ total: sql<number>`cast(count(*) as int)` }).from(companiesTable);
  const [{ total: totalEmployees }] = await db.select({ total: sql<number>`cast(count(*) as int)` }).from(employeesTable);

  const docs = await db.select({ expiryDate: documentsTable.expiryDate }).from(documentsTable);
  const totalDocuments = docs.length;
  let expiredDocuments = 0, expiringIn3Days = 0, expiringIn7Days = 0, expiringIn30Days = 0;
  for (const doc of docs) {
    const { diffDays, expired } = getDocStatus(doc.expiryDate);
    if (expired) expiredDocuments++;
    else if (diffDays <= 3) expiringIn3Days++;
    if (!expired && diffDays <= 7) expiringIn7Days++;
    if (!expired && diffDays <= 30) expiringIn30Days++;
  }

  const invoices = await db.select({ totalAmount: invoicesTable.totalAmount, paidAmount: invoicesTable.paidAmount, status: invoicesTable.status }).from(invoicesTable);
  const totalInvoices = invoices.length;
  let pendingInvoices = 0, totalRevenue = 0, outstandingAmount = 0;
  for (const inv of invoices) {
    const total = parseFloat(inv.totalAmount);
    const paid = parseFloat(String(inv.paidAmount));
    totalRevenue += total;
    outstandingAmount += Math.max(0, total - paid);
    if (inv.status !== "paid") pendingInvoices++;
  }

  return res.json({
    totalCompanies,
    totalEmployees,
    totalDocuments,
    expiredDocuments,
    expiringIn3Days,
    expiringIn7Days,
    expiringIn30Days,
    totalInvoices,
    pendingInvoices,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    outstandingAmount: Math.round(outstandingAmount * 100) / 100,
  });
});

router.get("/dashboard/expiry-watchlist", async (_req, res) => {
  const rows = await db
    .select({
      documentId: documentsTable.id,
      documentName: documentsTable.documentName,
      documentType: documentsTable.documentType,
      expiryDate: documentsTable.expiryDate,
      employeeId: employeesTable.id,
      employeeFirstName: employeesTable.firstName,
      employeeLastName: employeesTable.lastName,
      companyId: companiesTable.id,
      companyName: companiesTable.name,
    })
    .from(documentsTable)
    .leftJoin(employeesTable, eq(documentsTable.employeeId, employeesTable.id))
    .leftJoin(companiesTable, eq(employeesTable.companyId, companiesTable.id));

  const now = new Date();
  const watchlist = rows
    .map(r => {
      const expiry = new Date(r.expiryDate);
      const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return {
        documentId: r.documentId,
        documentName: r.documentName,
        documentType: r.documentType,
        expiryDate: r.expiryDate,
        daysUntilExpiry,
        employeeId: r.employeeId ?? 0,
        employeeName: r.employeeFirstName && r.employeeLastName ? `${r.employeeFirstName} ${r.employeeLastName}` : "Unknown",
        companyId: r.companyId ?? 0,
        companyName: r.companyName ?? "Unknown",
      };
    })
    .filter(r => r.daysUntilExpiry <= 30)
    .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

  return res.json(watchlist);
});

router.get("/dashboard/finance-summary", async (_req, res) => {
  const invoices = await db
    .select({
      inv: invoicesTable,
      companyName: companiesTable.name,
    })
    .from(invoicesTable)
    .leftJoin(companiesTable, eq(invoicesTable.companyId, companiesTable.id));

  let totalRevenue = 0, totalPaid = 0, totalOutstanding = 0;
  const byStatus = { pending: 0, partial: 0, paid: 0 };

  for (const row of invoices) {
    const total = parseFloat(row.inv.totalAmount);
    const paid = parseFloat(String(row.inv.paidAmount));
    totalRevenue += total;
    totalPaid += paid;
    totalOutstanding += Math.max(0, total - paid);
    const s = row.inv.status as "pending" | "partial" | "paid";
    if (s in byStatus) byStatus[s]++;
  }

  const recentInvoices = invoices
    .sort((a, b) => b.inv.createdAt.getTime() - a.inv.createdAt.getTime())
    .slice(0, 5)
    .map(r => {
      const total = parseFloat(r.inv.totalAmount);
      const paid = parseFloat(String(r.inv.paidAmount));
      return {
        id: r.inv.id,
        companyId: r.inv.companyId,
        companyName: r.companyName ?? null,
        invoiceNumber: r.inv.invoiceNumber,
        totalAmount: total,
        paidAmount: paid,
        outstandingAmount: Math.max(0, total - paid),
        status: r.inv.status as "pending" | "partial" | "paid",
        issueDate: r.inv.issueDate,
        dueDate: r.inv.dueDate,
        notes: r.inv.notes,
        items: (r.inv.items as unknown[]) ?? [],
        createdAt: r.inv.createdAt.toISOString(),
      };
    });

  return res.json({
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalPaid: Math.round(totalPaid * 100) / 100,
    totalOutstanding: Math.round(totalOutstanding * 100) / 100,
    invoicesByStatus: byStatus,
    recentInvoices,
  });
});

export default router;
