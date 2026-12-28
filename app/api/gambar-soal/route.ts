import { currentUser, isAdmin, linkedStudent } from "@/lib/auth";
import { service } from "@/lib/supabase";
import { IMAGE_BUCKET, validImageId } from "@/lib/question-image";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!validImageId(id)) return new Response(null, { status: 400 });
  const account = await currentUser();
  const db = service();
  if (!account || !(await isAdmin(account.id))) {
    const user = await linkedStudent() ?? account;
    if (!user) return new Response(null, { status: 401 });
    const { data } = await db.from("attempts").select("id")
      .eq("user_id", user.id).is("finished_at", null).gt("deadline_at", new Date().toISOString())
      .contains("items", JSON.stringify([{ imageId: id }])).limit(1).maybeSingle();
    if (!data) return new Response(null, { status: 404 });
  }

  const { data } = await db.storage.from(IMAGE_BUCKET).download(id + ".webp");
  if (!data) return new Response(null, { status: 404 });
  return new Response(data, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });
}
