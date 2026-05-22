import { Router } from "express";

const router = Router();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "HDO@2024";

router.post("/auth/login", (req, res) => {
  const { password } = req.body ?? {};
  if (!password || typeof password !== "string") {
    return res.status(400).json({ error: "Password required" });
  }
  if (password === ADMIN_PASSWORD) {
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: "Invalid password" });
});

export default router;
