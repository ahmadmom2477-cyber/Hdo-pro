import { Router } from "express";
import { supabase } from "../lib/supabase";
import { CreateEmployeeBody, UpdateEmployeeBody, ListEmployeesQueryParams } from "@workspace/api-zod";

const router = Router();

function fmt(r: any) {
  return {
    id: r.id,
    companyId: r.company_id,
    companyName: r.companies?.name ?? null,
    firstName: r.first_name,
    lastName: r.last_name,
    position: r.position,
    nationality: r.nationality,
    passportNumber: r.passport_number,
    email: r.email,
    phone: r.phone,
    photoUrl: r.photo_url,
    createdAt: r.created_at,
  };
}

router.get("/employees", async (req, res) => {
  const query = ListEmployeesQueryParams.safeParse(req.query);
  const companyId = query.success ? query.data.companyId : undefined;

  let q = supabase.from("employees").select("*, companies(name)").order("created_at", { ascending: false });
  if (companyId) q = q.eq("company_id", companyId) as any;

  const { data, error } = await q;
  if (error) return res.status(500).json({ error: error.message });
  return res.json((data ?? []).map(fmt));
});

router.post("/employees", async (req, res) => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const insert: any = {
    company_id: parsed.data.companyId,
    first_name: parsed.data.firstName,
    last_name: parsed.data.lastName,
  };
  if (parsed.data.position !== undefined) insert.position = parsed.data.position;
  if (parsed.data.nationality !== undefined) insert.nationality = parsed.data.nationality;
  if ((parsed.data as any).passportNumber !== undefined) insert.passport_number = (parsed.data as any).passportNumber;
  if (parsed.data.email !== undefined) insert.email = parsed.data.email;
  if (parsed.data.phone !== undefined) insert.phone = parsed.data.phone;
  if ((parsed.data as any).photoUrl !== undefined) insert.photo_url = (parsed.data as any).photoUrl;

  const { data, error } = await supabase.from("employees").insert(insert).select("*, companies(name)").single();
  if (error) return res.status(500).json({ error: error.message });
  return res.status(201).json(fmt(data));
});

router.get("/employees/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const { data, error } = await supabase.from("employees").select("*, companies(name)").eq("id", id).single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(data));
});

router.patch("/employees/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const update: any = {};
  const d = parsed.data as any;
  if (d.firstName !== undefined) update.first_name = d.firstName;
  if (d.lastName !== undefined) update.last_name = d.lastName;
  if (d.companyId !== undefined) update.company_id = d.companyId;
  if (d.position !== undefined) update.position = d.position;
  if (d.nationality !== undefined) update.nationality = d.nationality;
  if (d.passportNumber !== undefined) update.passport_number = d.passportNumber;
  if (d.email !== undefined) update.email = d.email;
  if (d.phone !== undefined) update.phone = d.phone;
  if (d.photoUrl !== undefined) update.photo_url = d.photoUrl;

  const { data, error } = await supabase.from("employees").update(update).eq("id", id).select("*, companies(name)").single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json(fmt(data));
});

router.delete("/employees/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  const { error } = await supabase.from("employees").delete().eq("id", id);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(204).send();
});

export default router;
