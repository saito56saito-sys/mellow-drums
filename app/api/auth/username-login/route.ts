
import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !/^[a-zA-Z0-9_]{3,20}$/.test(username) ||
      password.length === 0
    ) {
      return NextResponse.json(
        { error: "ユーザー名またはパスワードが正しくありません。" },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Supabaseの環境変数が不足しています。");
    }

    const admin = createAdminClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "ユーザー名またはパスワードが正しくありません。" },
        { status: 401 }
      );
    }

    const { data: userData, error: userError } =
      await admin.auth.admin.getUserById(profile.id);

    const email = userData.user?.email;

    if (userError || !email) {
      return NextResponse.json(
        { error: "ユーザー名またはパスワードが正しくありません。" },
        { status: 401 }
      );
    }

    const supabase = await createClient();

    const { error: loginError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (loginError) {
      return NextResponse.json(
        { error: "ユーザー名またはパスワードが正しくありません。" },
        { status: 401 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("ユーザー名ログインエラー:", error);

    return NextResponse.json(
      { error: "ログイン処理に失敗しました。" },
      { status: 500 }
    );
  }
}
