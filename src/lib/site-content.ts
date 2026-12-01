import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { site as defaults } from "@/lib/site";
import { tours as defaultTours, type Tour } from "@/lib/tours";

export type SiteSettings = {
  whatsappNumber: string;
  whatsappLabel: string;
  email: string;
  instagram: string;
  instagramHandle: string;
  location: string;
};

export const settingsKeys = ["site-content"] as const;

async function fetchContent() {
  const [settings, photos, overrides] = await Promise.all([
    supabase.from("site_settings").select("data").eq("id", 1).maybeSingle(),
    supabase.from("gallery_photos").select("*").order("sort_order").order("created_at"),
    supabase.from("tour_overrides").select("*"),
  ]);
  return {
    settings: (settings.data?.data ?? {}) as Partial<SiteSettings>,
    photos: photos.data ?? [],
    overrides: overrides.data ?? [],
  };
}

export function useSiteContent() {
  return useQuery({ queryKey: settingsKeys, queryFn: fetchContent, staleTime: 60_000 });
}

function clean<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "string" && v.trim() !== "")) as Partial<T>;
}

export function useSite() {
  const { data } = useSiteContent();
  const merged = { ...defaults, ...clean(data?.settings ?? {}) };
  const digits = merged.whatsappNumber.replace(/\D/g, "");
  return { ...merged, whatsappNumber: digits, whatsapp: `https://wa.me/${digits}` };
}

export function useTours(): Tour[] {
  const { data } = useSiteContent();
  return defaultTours.map((t) => {
    const o = data?.overrides.find((x) => x.slug === t.slug);
    return { ...t, price: o?.price || t.price, image: o?.image_url || t.image };
  });
}

export function useGallery() {
  return useSiteContent().data?.photos ?? [];
}
