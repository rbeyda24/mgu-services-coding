import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { bookingSchema } from "./booking";

export const submitBooking = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => bookingSchema.parse(data))
  .handler(async ({ data }) => {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const db = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const id = crypto.randomUUID();
    const { error } = await db.from("booking_requests").insert({
      id,
      name: data.name,
      email: data.email,
      car: data.car,
      vin: data.vin || null,
      preferred_time: data.time || null,
      notes: data.notes || null,
      package: data.pkg,
    });
    if (error) {
      console.error("booking insert failed", error.message);
      return { ok: false as const, error: "We couldn't save your request. Please try again." };
    }
    return { ok: true as const, ref: id.slice(0, 8).toUpperCase() };
  });
