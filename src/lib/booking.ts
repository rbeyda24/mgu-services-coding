import { z } from "zod";

export const bookingSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  car: z.string().trim().min(2, "Tell me your model & year").max(100),
  vin: z.string().trim().max(17, "VIN is 17 characters").optional(),
  time: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
  pkg: z.enum(["starter", "plus", "full"]),
});
export type BookingInput = z.infer<typeof bookingSchema>;
