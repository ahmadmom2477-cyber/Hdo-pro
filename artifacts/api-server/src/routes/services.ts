import { Router } from "express";
import { supabase } from "../lib/supabase";
import { CreateServiceBody, UpdateServiceBody } from "@workspace/api-zod";

const router = Router();

router.get("/services", async (_req, res) => {
  const { data, error } = await supabase.from("services").select("*").order("created_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  return res.json((data ?? []).map((s: any) => ({
    id: s.id, name: s.name, description: s.description,
    price: parseFloat(s.price), createdAt: s.created_at,
  })));
});

router.post("/services", async (req, res) => {
  const parsed = CreateServiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const { data, error } = await supabase
    .from("services")
    .insert({ name: parsed.data.name, description: parsed.data.description ?? null, price: String(parsed.data.price) })
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  return res.status(201).json({ id: data.id, name: data.name, description: data.description, price: parseFloat(data.price), createdAt: data.created_at });
});

router.patch("/services/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateServiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const update: any = {};
  if (parsed.data.name !== undefined) update.name = parsed.data.name;
  if (parsed.data.description !== undefined) update.description = parsed.data.description;
  if (parsed.data.price !== undefined) update.price = String(parsed.data.price);

  const { data, error } = await supabase.from("services").update(update).eq("id", id).select().single();
  if (error) return res.status(404).json({ error: "Not found" });
  return res.json({ id: data.id, name: data.name, description: data.description, price: parseFloat(data.price), createdAt: data.created_at });
});

router.delete("/services/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(204).send();
});

export default router;
