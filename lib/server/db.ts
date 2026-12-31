import { neon } from "@neondatabase/serverless";

// Created on first use, so building the app does not need the database.
let client: ReturnType<typeof neon<false, false>> | null = null;
export function db() {
  client ??= neon(process.env.DATABASE_URL!);
  return client;
}
