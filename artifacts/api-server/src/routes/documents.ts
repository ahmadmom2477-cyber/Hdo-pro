import { Router } from "express";
import { supabase } from "../lib/supabase";
import { CreateDocumentBody, UpdateDocumentBody, ListDocumentsQueryParams } from "@workspace/api-zod";

const router = Router();

function getStatus(expiryDate: string): "active" | "expired" | "expiring_soon" {
  const now = new Date();
  const expiry = new Date(expiryDate);
  const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "expired";
  if (diffDays <= 30) return "expiring_soon";
  return "active";
}

function fmt(r: any) {
  const empName = r.employees
    ? `${r.employees.first_name ?? ""} ${r.employees.last_name ?? ""}`.trim() || null
    : null;
  const companyName = r.companies?.name ?? r.employees?.companies?.name ?? null;
  const resolvedCompanyId = r.company_id ?? r.employees?.company_id ?? null;
  return {
    id: r.id,
    employeeId: r.employee_id,
    employeeName: empName,
    companyId: resolvedCompanyId,
    companyName,
    documentName: r.document_name,
    documentType: r.document_type,
    expiryDate: r.expiry_date,
    fileUrl: r.file_url,
    notes: r.notes,
    status: getStatus(r.expiry_date),
    createdAt: r.created_at,
  };
}

router.get("/documents", async (req, res) => {
  const query = ListDocumentsQueryParams.safeParse(req.query);
  const { employeeId, companyId } = query.success ? query.data : {} as any;

  let q = supabase
    .from("documents")
    .select("*, employees(first_name, last_name, company_id, companies(name)), companies(name)")
    .order("created_at", { ascending: false });

  if (employeeId) q = q.eq("employee_id", employeeId) as any;
  else if (companyId) q = q.or(`company_id.eq.${companyId},employees.company_id.eq.${companyId}`) as any;

  const { data, error } = await q;
  if (error) return res.status(500).json({ error: error.message });
  return res.json((data ?? []).map(fmt));
});

router.post("/documents", async (req, res) => {
  const parsed = CreateDocumentBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.format() });

  const d = parsed.data as any;
  const insert: any = {
    document_name: d.documentName,
    document_type: d.documentType,
    expiry_date: d.expiryDate,
  };
  if (d.employeeId !== undefined) insert.employee_id = d.employeeId;
  if (d.companyId !== undefined) insert.company_id = d.companyId;
  if (d.fileUrl !== undefined) insert.file_url = d.fileUrl;
  if (d.notes !== undefined) insert.notes = d.notes;

  const { data, error } = await supabase
    .from("documents")
    .insert(insert)
    .select("*, employees(first_name, last_name, company_id, companies(name)), companies(name)")
    .single();
  if (error) return res.status(500).json({ error: error.message });
  return res.status(201).json(fmt(data));
});

router.get("/documents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const { data, error } = await supabase
    .from("documents")
    .select("*, employees(first_name, last_name, company_id, companies(name)), companies(name)")
    .eq("id", id)
    .single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(data));
});

router.patch("/documents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateDocumentBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const update: any = {};
  const d = parsed.data as any;
  if (d.documentName !== undefined) update.document_name = d.documentName;
  if (d.documentType !== undefined) update.document_type = d.documentType;
  if (d.expiryDate !== undefined) update.expiry_date = d.expiryDate;
  if (d.fileUrl !== undefined) update.file_url = d.fileUrl;
  if (d.notes !== undefined) update.notes = d.notes;

  const { data, error } = await supabase
    .from("documents")
    .update(update)
    .eq("id", id)
    .select("*, employees(first_name, last_name, company_id, companies(name)), companies(name)")
    .single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(data));
});

router.delete("/documents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(204).send();
});

export default router;
