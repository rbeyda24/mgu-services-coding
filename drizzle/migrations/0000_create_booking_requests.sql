CREATE TABLE public.booking_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 255),
  car text NOT NULL CHECK (char_length(car) BETWEEN 2 AND 100),
  vin text CHECK (vin IS NULL OR char_length(vin) <= 17),
  package text NOT NULL CHECK (package IN ('starter','plus','full')),
  preferred_time text CHECK (preferred_time IS NULL OR char_length(preferred_time) <= 100),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000)
);
GRANT INSERT ON public.booking_requests TO anon;
GRANT ALL ON public.booking_requests TO service_role;
ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can submit a booking request" ON public.booking_requests FOR INSERT TO anon WITH CHECK (true);