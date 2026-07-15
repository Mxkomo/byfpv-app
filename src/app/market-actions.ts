"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  MARKET_COOKIE_MAX_AGE_SECONDS,
  MARKET_COOKIE_NAME,
  parseMarketActionInput,
} from "@/lib/market/market-context";

export async function changeMarketAction(formData: FormData) {
  const parsed = parseMarketActionInput({
    countryCode: formData.get("countryCode"),
    returnTo: formData.get("returnTo"),
  });

  if (!parsed) {
    redirect("/");
  }

  const cookieStore = await cookies();

  cookieStore.set(MARKET_COOKIE_NAME, parsed.countryCode, {
    path: "/",
    sameSite: "lax",
    maxAge: MARKET_COOKIE_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  });

  revalidatePath("/");
  revalidatePath("/review");
  redirect(parsed.returnTo);
}
