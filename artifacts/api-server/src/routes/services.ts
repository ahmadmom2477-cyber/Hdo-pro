import { Router } from "express";
import { db, servicesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateServiceBody, UpdateServiceBody } from "@workspace/api-zod";

const router = Router();

router.get("/services", async (_req, res) => {
  const services = await db.select().from(servicesTable);
  return res.json(services.map(s => ({
    ...s,
    price: parseFloat(s.price),
    createdAt: s.createdAt.toISOString(),
  })));
});

router.post("/services", async (req, res) => {
  const parsed = CreateServiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [service] = await db
    .insert(servicesTable)
    .values({ name: parsed.data.name, description: parsed.data.description, price: String(parsed.data.price) })
    .returning();

  return res.status(201).json({ ...service, price: parseFloat(service.price), createdAt: service.createdAt.toISOString() });
});

router.patch("/services/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateServiceBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.description !== undefined) updateData.description = parsed.data.description;
  if (parsed.data.price !== undefined) updateData.price = String(parsed.data.price);

  const [updated] = await db
    .update(servicesTable)
    .set(updateData)
    .where(eq(servicesTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json({ ...updated, price: parseFloat(updated.price), createdAt: updated.createdAt.toISOString() });
});

router.delete("/services/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  await db.delete(servicesTable).where(eq(servicesTable.id, id));
  return res.status(204).send();
});

export default router;
