import { Router } from "express";
import {
  createHold,
  EventNotFoundError,
  HoldRefusedError,
} from "./holds.service.js";
import { getUserIdByEmail } from "../users/users.repo.js";

function isId(value: unknown): boolean {
  return typeof value === "string" && /^\d+$/.test(value);
}

function isListOfIds(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(isId) &&
    new Set(value).size === value.length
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

  if (!isId(eventId) || !isListOfIds(seatIds)) {
    res.status(400).json({ error: "eventId and seatIds must be text ids, with no repeats" });
    return;
  }

  // There is no login yet, so every hold belongs to the seeded test customer.
  const userId = await getUserIdByEmail("customer@example.com");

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
    if (error instanceof EventNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    throw error;
  }
});
