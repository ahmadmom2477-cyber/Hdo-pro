import { Router } from "express";
import { supabase } from "../lib/supabase";
import { CreateInvoiceBody, UpdateInvoiceBody, ListInvoicesQueryParams } from "@workspace/api-zod";

const router = Router();

async function getNextInvoiceNumber(): Promise<string> {
  const { data } = await supabase.from("invoices").select("invoice_number");
  let max = 0;
  for (const r of data ?? []) {
    const num = parseInt((r.invoice_number ?? "").replace(/^INV-0*/, "") || "0");
    if (num > max) max = num;
  }
  return `INV-${String(max + 1).padStart(7, "0")}`;
}

function calcStatus(paid: number, total: number): string {
  if (paid >= total) return "paid";
  if (paid > 0) return "partial";
  return "pending";
}

function fmt(r: any) {
  const total = parseFloat(r.total_amount ?? "0");
  const paid = parseFloat(r.paid_amount ?? "0");
  const empName = r.employees
    ? `${r.employees.first_name ?? ""} ${r.employees.last_name ?? ""}`.trim() || null
    : null;
  return {
    id: r.id,
    companyId: r.company_id ?? null,
    companyName: r.companies?.name ?? null,
    employeeId: r.employee_id ?? null,
    employeeName: empName,
    invoiceNumber: r.invoice_number,
    totalAmount: total,
    paidAmount: paid,
    outstandingAmount: Math.max(0, total - paid),
    status: r.status as "pending" | "partial" | "paid",
    issueDate: r.issue_date,
    dueDate: r.due_date ?? null,
    notes: r.notes ?? null,
    items: r.items ?? [],
    createdAt: r.created_at,
  };
}

const INV_SELECT = "*, companies(name), employees(first_name, last_name)";

router.get("/invoices", async (req, res) => {
  const query = ListInvoicesQueryParams.safeParse(req.query);
  const { companyId, status } = query.success ? query.data : {} as any;
  const employeeId = req.query.employeeId ? parseInt(req.query.employeeId as string) : undefined;

  let q = supabase.from("invoices").select(INV_SELECT).order("created_at", { ascending: false });
  if (companyId) q = q.eq("company_id", companyId) as any;
  else if (employeeId) q = q.eq("employee_id", employeeId) as any;

  const { data, error } = await q;
  if (error) return res.status(500).json({ error: error.message });
  let result = (data ?? []).map(fmt);
  if (status) result = result.filter((i: any) => i.status === status);
  return res.json(result);
});

router.post("/invoices", async (req, res) => {
  const parsed = CreateInvoiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.format() });

  const invoiceNumber = await getNextInvoiceNumber();
  const total = parsed.data.totalAmount;
  const paid = parsed.data.paidAmount ?? 0;
  const status = calcStatus(paid, total);

  const insert: any = {
    invoice_number: invoiceNumber,
    total_amount: String(total),
    paid_amount: String(paid),
    status,
    issue_date: parsed.data.issueDate,
    items: parsed.data.items ?? [],
  };
  if (parsed.data.companyId !== undefined) insert.company_id = parsed.data.companyId;
  if (parsed.data.employeeId !== undefined) insert.employee_id = parsed.data.employeeId;
  if (parsed.data.dueDate !== undefined) insert.due_date = parsed.data.dueDate;
  if (parsed.data.notes !== undefined) insert.notes = parsed.data.notes;

  const { data, error } = await supabase.from("invoices").insert(insert).select(INV_SELECT).single();
  if (error) return res.status(500).json({ error: error.message });

  if (parsed.data.companyId) {
    await supabase.from("wallet_transactions").insert({
      company_id: parsed.data.companyId,
      type: "deduction",
      amount: String(total),
      description: `Invoice ${invoiceNumber}`,
      reference_id: data.id,
      reference_type: "invoice",
    });
    const { data: co } = await supabase.from("companies").select("wallet_balance").eq("id", parsed.data.companyId).single();
    const newBal = parseFloat(co?.wallet_balance ?? "0") - total;
    await supabase.from("companies").update({ wallet_balance: String(newBal) }).eq("id", parsed.data.companyId);
  }

  return res.status(201).json(fmt(data));
});

router.get("/invoices/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  const { data, error } = await supabase.from("invoices").select(INV_SELECT).eq("id", id).single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(data));
});

router.patch("/invoices/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateInvoiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const update: any = {};
  const d = parsed.data as any;
  if (d.totalAmount !== undefined) update.total_amount = String(d.totalAmount);
  if (d.paidAmount !== undefined) update.paid_amount = String(d.paidAmount);
  if (d.status !== undefined) update.status = d.status;
  if (d.dueDate !== undefined) update.due_date = d.dueDate;
  if (d.notes !== undefined) update.notes = d.notes;
  if (d.items !== undefined) update.items = d.items;

  if (d.paidAmount !== undefined && !d.status) {
    const { data: cur } = await supabase.from("invoices").select("total_amount").eq("id", id).single();
    const total = d.totalAmount ?? parseFloat(cur?.total_amount ?? "0");
    update.status = calcStatus(d.paidAmount, total);
  }

  const { data, error } = await supabase.from("invoices").update(update).eq("id", id).select(INV_SELECT).single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(data));
});

router.delete("/invoices/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const { data: inv } = await supabase.from("invoices").select("company_id, total_amount").eq("id", id).single();
  if (inv?.company_id) {
    await supabase.from("wallet_transactions").delete().eq("reference_id", id).eq("reference_type", "invoice");
    const { data: co } = await supabase.from("companies").select("wallet_balance").eq("id", inv.company_id).single();
    const newBal = parseFloat(co?.wallet_balance ?? "0") + parseFloat(inv.total_amount);
    await supabase.from("companies").update({ wallet_balance: String(newBal) }).eq("id", inv.company_id);
  }

  const { error } = await supabase.from("invoices").delete().eq("id", id);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(204).send();
});

export default router;
