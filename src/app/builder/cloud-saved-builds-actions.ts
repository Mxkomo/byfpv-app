"use server";

import { createClient } from "@/lib/supabase/server";

const USER_SAVED_BUILDS_TABLE = "user_saved_builds";

export type CloudSavedBuildRecord = {
  id: string;
  name: string;
  selection: unknown;
  createdAt: string;
  updatedAt: string;
};

type UserSavedBuildRow = {
  build_id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
};

export async function loadCloudSavedBuilds(): Promise<CloudSavedBuildRecord[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .select("build_id, name, selection, created_at, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return (data as UserSavedBuildRow[]).map((row) => ({
    id: row.build_id,
    name: row.name,
    selection: row.selection,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
