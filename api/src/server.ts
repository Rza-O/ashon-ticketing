import express from "express";
import { pool } from "./db.js";

const app = express();

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.get("/events/:id", async (req, res) => {
  const eventId = req.params.id;

  const result = await pool.query(
    "SELECT id, name, starts_at FROM events WHERE id = $1",
    [eventId],
  );

  const event = result.rows[0];

  if (!event) {
    res.status(404).json({ error: "Event Not found" });
    return;
  }

  res.json(event);
});

app.listen(3000, () => {
  console.log("API running on localhost:3000");
});
