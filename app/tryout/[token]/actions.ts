"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LINK_COOKIE } from "@/lib/auth";
import { readStudentLink } from "@/lib/share-link";

/** A tap, not the visit itself, signs the student in: chat apps open links by themselves to build previews. */
export async function enterTryout(token: string) {
  if (typeof token !== "string" || !(await readStudentLink(token))) redirect("/masuk?status=tautan");
  (await cookies()).set(LINK_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.SITE_URL?.startsWith("https://"), path: "/",
    // Long enough for any tryout, short enough for a borrowed phone. The link itself can be opened again.
    maxAge: 24 * 60 * 60,
  });
  redirect("/murid");
}
