import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { settingsKeys, useGallery, useSite, useTours } from "@/lib/site-content";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Ninea Holidays" },
      { name: "description", content: "Manage photos, prices and contact details." },
      { property: "og:title", content: "Admin — Ninea Holidays" },
      { property: "og:description", content: "Manage photos, prices and contact details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const field =
  "w-full rounded-xl bg-coal/70 px-4 py-2.5 text-[14px] text-glow ring-1 ring-hairline outline-none focus:ring-gold";
const label = "mb-1 block text-[10px] uppercase tracking-[0.2em] text-mist";
const btn =
  "rounded-full bg-glow px-5 py-2.5 text-[11px] uppercase tracking-[0.15em] text-ink transition-transform active:scale-95 disabled:opacity-60";
const card = "rounded-3xl bg-glass/60 p-5 ring-1 ring-hairline sm:p-6";

async function uploadImage(file: File) {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("site-media").upload(path, file, { contentType: file.type });
  if (error) throw error;
  const { data, error: e2 } = await supabase.storage
    .from("site-media")
    .createSignedUrl(path, 60 * 60 * 24 * 365 * 20);
  if (e2 || !data) throw e2 ?? new Error("Could not create link");
  return data.signedUrl;
}

function AdminPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me, isLoading } = useQuery({
    queryKey: ["admin-check"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { data } = await supabase.rpc("has_role", { _user_id: u.user!.id, _role: "admin" });
      return { email: u.user?.email ?? "", isAdmin: !!data };
    },
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (isLoading) return <Shell onSignOut={signOut}><p className="text-mist">Loading…</p></Shell>;
  if (!me?.isAdmin)
    return (
      <Shell onSignOut={signOut} email={me?.email}>
        <p className="text-[14px] text-mist">
          This account doesn't have admin access. Only the Ninea Holidays team accounts can edit the website.
        </p>
      </Shell>
    );

  return (
    <Shell onSignOut={signOut} email={me.email}>
      <ContactSettings />
      <GalleryManager />
      <ToursManager />
    </Shell>
  );
}

function Shell({ children, onSignOut, email }: { children: ReactNode; onSignOut: () => void; email?: string | undefined }) {
  return (
    <div className="min-h-screen bg-background font-sans text-glow">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 pt-6">
        <a href="/" className="font-script text-3xl text-gold">Ninea</a>
        <div className="flex items-center gap-3">
          {email && <span className="hidden text-[11px] text-mist sm:inline">{email}</span>}
          <button onClick={onSignOut} className="text-[11px] uppercase tracking-[0.2em] text-mist hover:text-glow">
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-6 px-5 pb-16 pt-8">
        <h1 className="font-display text-4xl italic">Website admin</h1>
        {children}
      </main>
    </div>
  );
}

function ContactSettings() {
  const site = useSite();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = Object.fromEntries(
      ["whatsappNumber", "whatsappLabel", "email", "instagram", "instagramHandle", "location"].map((k) => [
        k,
        String(fd.get(k) ?? "").trim(),
      ]),
    );
    setBusy(true);
    const { error } = await supabase.from("site_settings").update({ data, updated_at: new Date().toISOString() }).eq("id", 1);
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success("Contact details saved");
    qc.invalidateQueries({ queryKey: settingsKeys });
  }

  const fields: [keyof typeof site, string, string][] = [
    ["whatsappNumber", "WhatsApp number (digits, with country code)", "255753242884"],
    ["whatsappLabel", "Phone shown on site", "+255 753 242 884"],
    ["email", "Email", "nineaholidays@gmail.com"],
    ["instagramHandle", "Instagram handle", "@nineaholidays"],
    ["instagram", "Instagram link", "https://www.instagram.com/nineaholidays"],
    ["location", "Location", "Zanzibar, Tanzania"],
  ];

  return (
    <section className={card}>
      <h2 className="font-display text-2xl italic">Contact details</h2>
      <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2" key={site.email + site.whatsappNumber}>
        {fields.map(([k, l, ph]) => (
          <div key={k}>
            <label className={label} htmlFor={k}>{l}</label>
            <input id={k} name={k} defaultValue={String(site[k])} placeholder={ph} className={field} />
          </div>
        ))}
        <div className="sm:col-span-2">
          <button disabled={busy} className={btn}>{busy ? "Saving…" : "Save details"}</button>
        </div>
      </form>
    </section>
  );
}

function GalleryManager() {
  const photos = useGallery();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file") as File | null;
    if (!file || file.size === 0) return void toast.error("Choose a photo first");
    setBusy(true);
    try {
      const url = await uploadImage(file);
      const { error } = await supabase.from("gallery_photos").insert({
        image_url: url,
        caption: String(fd.get("caption") ?? "").trim(),
        sort_order: photos.length,
      });
      if (error) throw error;
      toast.success("Photo added to the homepage");
      form.reset();
      qc.invalidateQueries({ queryKey: settingsKeys });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Remove this photo from the website?")) return;
    const { error } = await supabase.from("gallery_photos").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: settingsKeys });
  }

  return (
    <section className={card}>
      <h2 className="font-display text-2xl italic">Tour photos</h2>
      <p className="mt-1 text-[12px] text-mist">These appear in "Moments from our tours" on the homepage.</p>
      <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className={label} htmlFor="file">Photo</label>
          <input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="caption">Caption</label>
          <input id="caption" name="caption" placeholder="e.g. Sunset dhow, Nungwi" className={field} />
        </div>
        <button disabled={busy} className={btn}>{busy ? "Uploading…" : "Add photo"}</button>
      </form>
      {photos.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((p) => (
            <figure key={p.id} className="relative overflow-hidden rounded-2xl ring-1 ring-hairline">
              <img src={p.image_url} alt={p.caption} className="aspect-3/4 w-full object-cover" />
              <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-ink/80 px-2 py-1.5">
                <span className="truncate text-[10px] text-glow">{p.caption}</span>
                <button onClick={() => remove(p.id)} className="text-[10px] uppercase tracking-[0.15em] text-gold">
                  Remove
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

function ToursManager() {
  const tours = useTours();
  const qc = useQueryClient();
  const [busySlug, setBusySlug] = useState<string | null>(null);

  async function save(e: FormEvent<HTMLFormElement>, slug: string) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file") as File | null;
    setBusySlug(slug);
    try {
      const row: { slug: string; price: string; updated_at: string; image_url?: string } = {
        slug,
        price: String(fd.get("price") ?? "").trim(),
        updated_at: new Date().toISOString(),
      };
      if (file && file.size > 0) row.image_url = await uploadImage(file);
      const { error } = await supabase.from("tour_overrides").upsert(row);
      if (error) throw error;
      toast.success("Tour updated");
      qc.invalidateQueries({ queryKey: settingsKeys });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusySlug(null);
    }
  }

  return (
    <section className={card}>
      <h2 className="font-display text-2xl italic">Tours — prices & pictures</h2>
      <div className="mt-4 space-y-4">
        {tours.map((t) => (
          <form
            key={t.slug + t.price + t.image}
            onSubmit={(e) => save(e, t.slug)}
            className="grid gap-3 rounded-2xl bg-coal/40 p-3 ring-1 ring-hairline sm:grid-cols-[80px_1fr_1fr_auto] sm:items-end"
          >
            <img src={t.image} alt={t.alt} className="size-20 rounded-xl object-cover" />
            <div>
              <p className="mb-1 font-display text-lg">{t.title}</p>
              <label className={label} htmlFor={`price-${t.slug}`}>Price</label>
              <input id={`price-${t.slug}`} name="price" defaultValue={t.price} className={field} />
            </div>
            <div>
              <label className={label} htmlFor={`file-${t.slug}`}>New picture (optional)</label>
              <input id={`file-${t.slug}`} name="file" type="file" accept="image/jpeg,image/png,image/webp" className={field} />
            </div>
            <button disabled={busySlug === t.slug} className={btn}>{busySlug === t.slug ? "Saving…" : "Save"}</button>
          </form>
        ))}
      </div>
    </section>
  );
}
