import { Router } from "express";
import { supabase } from "../lib/supabase";
import { CreateCompanyBody, UpdateCompanyBody } from "@workspace/api-zod";

const router = Router();

router.get("/companies", async (_req, res) => {
  const { data, error } = await supabase
    .from("companies")
    .select("*, employees(id)")
    .order("created_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json(
    (data ?? []).map((c: any) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      logoUrl: c.logo_url,
      walletBalance: parseFloat(c.wallet_balance ?? "0"),
      createdAt: c.created_at,
      employeeCount: Array.isArray(c.employees) ? c.employees.length : 0,
    }))
  );
});

router.post("/companies", async (req, res) => {
  const parsed = CreateCompanyBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const { data, error } = await supabase
    .from("companies")
    .insert({ name: parsed.data.name, description: parsed.data.description ?? null, logo_url: parsed.data.logoUrl ?? null })
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  return res.status(201).json({
    id: data.id, name: data.name, description: data.description,
    logoUrl: data.logo_url, walletBalance: parseFloat(data.wallet_balance ?? "0"),
    createdAt: data.created_at, employeeCount: 0,
  });
});

router.get("/companies/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const { data, error } = await supabase
    .from("companies")
    .select("*, employees(id)")
    .eq("id", id)
    .single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json({
    id: data.id, name: data.name, description: data.description,
    logoUrl: data.logo_url, walletBalance: parseFloat(data.wallet_balance ?? "0"),
    createdAt: data.created_at, employeeCount: Array.isArray(data.employees) ? data.employees.length : 0,
  });
});

router.patch("/companies/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateCompanyBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const update: any = {};
  if (parsed.data.name !== undefined) update.name = parsed.data.name;
  if (parsed.data.description !== undefined) update.description = parsed.data.description;
  if ((parsed.data as any).logoUrl !== undefined) update.logo_url = (parsed.data as any).logoUrl;

  const { data, error } = await supabase.from("companies").update(update).eq("id", id).select().single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json({
    id: data.id, name: data.name, description: data.description,
    logoUrl: data.logo_url, walletBalance: parseFloat(data.wallet_balance ?? "0"),
    createdAt: data.created_at, employeeCount: 0,
  });
});

router.delete("/companies/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  const { error } = await supabase.from("companies").delete().eq("id", id);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(204).send();
});

export default router;
