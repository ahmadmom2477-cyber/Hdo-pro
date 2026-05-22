import { Router } from "express";
import { supabase } from "../lib/supabase";

const router = Router();

function getDocStatus(expiryDate: string) {
  const now = new Date();
  const expiry = new Date(expiryDate);
  const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return { diffDays, expired: diffDays < 0 };
}

router.get("/dashboard/stats", async (_req, res) => {
  const [{ count: totalCompanies }, { count: totalEmployees }, { data: docs }, { data: invoices }] = await Promise.all([
    supabase.from("companies").select("*", { count: "exact", head: true }),
    supabase.from("employees").select("*", { count: "exact", head: true }),
    supabase.from("documents").select("expiry_date"),
    supabase.from("invoices").select("total_amount, paid_amount, status"),
  ]);

  let expiredDocuments = 0, expiringIn3Days = 0, expiringIn7Days = 0, expiringIn30Days = 0;
  for (const doc of docs ?? []) {
    const { diffDays, expired } = getDocStatus(doc.expiry_date);
    if (expired) expiredDocuments++;
    else if (diffDays <= 3) expiringIn3Days++;
    if (!expired && diffDays <= 7) expiringIn7Days++;
    if (!expired && diffDays <= 30) expiringIn30Days++;
  }

  let pendingInvoices = 0, totalRevenue = 0, outstandingAmount = 0;
  for (const inv of invoices ?? []) {
    const total = parseFloat(inv.total_amount);
    const paid = parseFloat(inv.paid_amount ?? "0");
    totalRevenue += total;
    outstandingAmount += Math.max(0, total - paid);
    if (inv.status !== "paid") pendingInvoices++;
  }

  return res.json({
    totalCompanies: totalCompanies ?? 0,
    totalEmployees: totalEmployees ?? 0,
    totalDocuments: (docs ?? []).length,
    expiredDocuments,
    expiringIn3Days,
    expiringIn7Days,
    expiringIn30Days,
    totalInvoices: (invoices ?? []).length,
    pendingInvoices,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    outstandingAmount: Math.round(outstandingAmount * 100) / 100,
  });
});

router.get("/dashboard/expiry-watchlist", async (_req, res) => {
  const { data, error } = await supabase
    .from("documents")
    .select("id, document_name, document_type, expiry_date, employees(id, first_name, last_name, company_id, companies(id, name))");
  if (error) return res.status(500).json({ error: error.message });

  const now = new Date();
  const watchlist = (data ?? [])
    .map((r: any) => {
      const expiry = new Date(r.expiry_date);
      const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const emp = r.employees;
      const empName = emp ? `${emp.first_name ?? ""} ${emp.last_name ?? ""}`.trim() : "Unknown";
      const companyName = emp?.companies?.name ?? "Unknown";
      return {
        documentId: r.id,
        documentName: r.document_name,
        documentType: r.document_type,
        expiryDate: r.expiry_date,
        daysUntilExpiry,
        employeeId: emp?.id ?? 0,
        employeeName: empName,
        companyId: emp?.companies?.id ?? 0,
        companyName,
      };
    })
    .filter((r: any) => r.daysUntilExpiry <= 30)
    .sort((a: any, b: any) => a.daysUntilExpiry - b.daysUntilExpiry);

  return res.json(watchlist);
});

router.get("/dashboard/finance-summary", async (_req, res) => {
  const { data, error } = await supabase
    .from("invoices")
    .select("id, company_id, invoice_number, total_amount, paid_amount, status, issue_date, due_date, notes, items, created_at, companies(name)")
    .order("created_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });

  let totalRevenue = 0, totalPaid = 0, totalOutstanding = 0;
  const byStatus = { pending: 0, partial: 0, paid: 0 };

  for (const row of data ?? []) {
    const total = parseFloat(row.total_amount);
    const paid = parseFloat(row.paid_amount ?? "0");
    totalRevenue += total;
    totalPaid += paid;
    totalOutstanding += Math.max(0, total - paid);
    const s = row.status as "pending" | "partial" | "paid";
    if (s in byStatus) byStatus[s]++;
  }

  const recentInvoices = (data ?? []).slice(0, 5).map((r: any) => {
    const total = parseFloat(r.total_amount);
    const paid = parseFloat(r.paid_amount ?? "0");
    return {
      id: r.id, companyId: r.company_id, companyName: r.companies?.name ?? null,
      invoiceNumber: r.invoice_number, totalAmount: total, paidAmount: paid,
      outstandingAmount: Math.max(0, total - paid), status: r.status,
      issueDate: r.issue_date, dueDate: r.due_date, notes: r.notes,
      items: r.items ?? [], createdAt: r.created_at,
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
