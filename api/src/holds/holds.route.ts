import { Router } from "express";
import { createHold, HoldRefusedError } from "./holds.service.js";

function isListOfIds(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((id) => typeof id === "string")
  );
}

export const holdsRouter = Router();

holdsRouter.post("/holds", async (req, res) => {
  const { eventId, seatIds } = req.body;
  const idempotencyKey = req.get("Idempotency-Key");

  if (!idempotencyKey) {
    res.status(400).json({ error: "Idempotency-Key header is missing" });
    return;
  }

  if (typeof eventId !== "string" || !isListOfIds(seatIds)) {
    res.status(400).json({ error: "eventId and seatIds must be text ids" });
    return;
  }

  const userId = "4"; //temp

  try {
    const holdId = await createHold({
      userId,
      eventId,
      seatIds,
      idempotencyKey,
    });
    res.status(201).json({ holdId });
  } catch (error) {
    if (error instanceof HoldRefusedError) {
      res.status(409).json({ violations: error.violations });
      return;
    }
    throw error;
  }
});
