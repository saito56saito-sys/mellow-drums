
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Music2, Heart, Mail, Lock } from "lucide-react";

export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const identifier = email.trim();

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: identifier,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) throw error;

        if (data.session) {
          router.replace("/");
          router.refresh();
        } else {
          setMessage(
            "登録確認メールを送信しました。メール内のリンクから登録を完了してください。"
          );
        }
      } else {
        if (identifier.includes("@")) {
          // メールアドレスでログイン
          const { error } = await supabase.auth.signInWithPassword({
            email: identifier,
            password,
          });

          if (error) throw error;
        } else {
          // ユーザー名でログイン
          const response = await fetch("/api/auth/username-login", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              username: identifier,
              password,
            }),
          });

          const result = await response.json();

          if (!response.ok) {
            throw new Error(
              result.error || "ログインに失敗しました。"
            );
          }
        }

        router.replace("/");
        router.refresh();
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "エラーが発生しました。"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FBF9F8] px-5 py-10 text-[#51434D]">
      <div className="w-full max-w-md rounded-[28px] border border-[#F0E9EC] bg-white p-8 shadow-sm sm:p-10">

        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5EAF0]">
            <Music2 size={30} className="text-[#B47D9F]" />
          </div>

          <h1 className="text-3xl font-bold">
            mellow<span className="text-[#C38BAF]">.</span>
          </h1>

          <p className="mt-2 text-xs tracking-widest text-[#AE9DA7]">
            DRUM COMPANION ♡
          </p>

          <h2 className="mt-8 text-xl font-semibold">
            {isSignUp ? "アカウントを作成" : "おかえりなさい"}
          </h2>

          <p className="mt-2 text-sm text-[#A898A1]">
            {isSignUp
              ? "あなた専用のドラムスペースを作ろう。"
              : "今日も楽しくドラムを練習しよう。"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm font-medium">
              {isSignUp
                ? "メールアドレス"
                : "メールアドレス / ユーザー名"}
            </label>

            <div className="flex items-center gap-3 rounded-xl border border-[#EEE7EA] px-4">
              <Mail size={18} className="text-[#B99BAD]" />
              <input
                type={isSignUp ? "email" : "text"}
                required
                autoComplete={isSignUp ? "email" : "username"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  isSignUp
                    ? "example@email.com"
                    : "メールアドレスまたはユーザー名"
                }
                className="w-full bg-transparent py-3 text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              パスワード
            </label>

            <div className="flex items-center gap-3 rounded-xl border border-[#EEE7EA] px-4">
              <Lock size={18} className="text-[#B99BAD]" />
              <input
                type="password"
                required
                minLength={8}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8文字以上"
                className="w-full bg-transparent py-3 text-sm outline-none"
              />
            </div>
          </div>

          {message && (
            <p
              role="status"
              className="rounded-xl bg-[#F8F0F4] p-3 text-sm leading-6 text-[#A16F8D]"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#C38BAF] py-3.5 text-sm font-semibold text-white transition hover:bg-[#AE7799] disabled:opacity-50"
          >
            {loading
              ? "処理中..."
              : isSignUp
                ? "アカウントを作成する"
                : "ログインする"}
          </button>
        </form>

        <div className="my-6 flex items-center justify-center gap-2 text-xs text-[#B9AAB2]">
          <Heart size={13} />
          音楽への愛を込めて ♡
        </div>

        <button
          onClick={() => {
            setIsSignUp(!isSignUp);
            setMessage("");
            setEmail("");
            setPassword("");
          }}
          className="w-full text-center text-sm text-[#AD7898] hover:underline"
        >
          {isSignUp
            ? "すでにアカウントをお持ちの方はこちら"
            : "初めての方はこちら（新規登録）"}
        </button>
      </div>
    </main>
  );
}
