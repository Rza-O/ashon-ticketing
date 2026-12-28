import { pool } from "../db.js";

export async function getUserIdByEmail(email: string): Promise<string> {
  const result = await pool.query<{ id: string }>(
    "SELECT id FROM users WHERE email = $1",
    [email],
  );

  const user = result.rows[0];
  if (!user) throw new Error(`User ${email} does not exist`);

  return user.id;
}
