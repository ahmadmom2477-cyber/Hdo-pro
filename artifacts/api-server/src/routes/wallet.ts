import { Router } from "express";
import { supabase } from "../lib/supabase";

const router = Router();

router.get("/companies/:id/wallet/transactions", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const { data: company, error: ce } = await supabase.from("companies").select("id").eq("id", id).single();
  if (ce || !company) return res.status(404).json({ error: "Not found" });

  const { data, error } = await supabase
    .from("wallet_transactions")
    .select("*")
    .eq("company_id", id)
    .order("created_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });

  return res.json((data ?? []).map((t: any) => ({
    id: t.id, companyId: t.company_id, type: t.type,
    amount: parseFloat(t.amount), description: t.description ?? null,
    referenceId: t.reference_id ?? null, referenceType: t.reference_type ?? null,
    createdAt: t.created_at,
  })));
});

router.post("/companies/:id/wallet/deposit", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const amount = parseFloat(req.body?.amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: "Invalid amount" });
  const description: string | undefined = req.body?.description;

  const { data: company, error: ce } = await supabase.from("companies").select("id, wallet_balance").eq("id", id).single();
  if (ce || !company) return res.status(404).json({ error: "Not found" });

  const { data: txn, error } = await supabase.from("wallet_transactions").insert({
    company_id: id, type: "deposit",
    amount: String(amount),
    description: description ?? `Deposit — AED ${amount.toLocaleString()}`,
  }).select().single();
  if (error) return res.status(500).json({ error: error.message });

  const newBalance = parseFloat(company.wallet_balance ?? "0") + amount;
  await supabase.from("companies").update({ wallet_balance: String(newBalance) }).eq("id", id);

  return res.status(201).json({
    id: txn.id, companyId: txn.company_id, type: txn.type,
    amount: parseFloat(txn.amount), description: txn.description ?? null,
    referenceId: txn.reference_id ?? null, referenceType: txn.reference_type ?? null,
    createdAt: txn.created_at,
  });
});

export default router;
