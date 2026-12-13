import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const [
      { data: setting, error: settingErr },
      { data: menus, error: menusErr },
      { data: extras, error: extrasErr },
    ] = await Promise.all([
      supabase.from("settings").select("is_open").eq("id", true).single(),
      supabase
        .from("menus")
        .select("id, code, name, category, price, image_url, is_available, sort_order")
        .order("sort_order", { ascending: true })
        .order("code", { ascending: true }),
      supabase
        .from("extras")
        .select("id, code, name, price, is_available, sort_order")
        .eq("is_available", true)
        .order("sort_order", { ascending: true }),
    ]);

    if (settingErr && settingErr.code !== "PGRST116") {
      throw new Error(settingErr.message);
    }
    if (menusErr) throw new Error(menusErr.message);
    if (extrasErr) throw new Error(extrasErr.message);

    return NextResponse.json({
      is_open: setting?.is_open ?? true,
      menus: menus ?? [],
      extras: extras ?? [],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memuat data warung.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
