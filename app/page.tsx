
"use client";
//import { useState } from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AudioLines,
  Music2,
  CalendarDays,
  ListMusic,
  Drum,
  ClipboardCheck,
  Clock3,
  Heart,
  Menu,
  X,
  Sparkles,
  ChevronRight,
  Pencil
} from "lucide-react";
import Metronome from "@/components/Metronome";
import MySongs from "@/components/MySongs";
import PracticeLogs from "@/components/PracticeLogs";
import Setlists from "@/components/Setlists";
import LivePreparation from "@/components/LivePreparation";

const navigation = [
  { id: "home", label: "ホーム", icon: Music2 },
  { id: "metronome", label: "メトロノーム", icon: AudioLines },
  { id: "songs", label: "マイソング", icon: Music2 },
  { id: "practice", label: "練習記録", icon: CalendarDays },
  { id: "setlist", label: "セットリスト", icon: ListMusic },
  { id: "live", label: "ライブ準備", icon: ClipboardCheck },
];

const features = [
  {
    id: "metronome",
    title: "メトロノーム",
    subtitle: "正確なテンポを刻もう。",
    icon: AudioLines,
    color: "bg-[#F3E5EF]",
    iconColor: "text-[#B47D9F]",
  },
  {
    id: "songs",
    title: "マイソング",
    subtitle: "練習する曲を管理しよう。",
    icon: Music2,
    color: "bg-[#EDEAF8]",
    iconColor: "text-[#9384C5]",
  },
  {
    id: "practice",
    title: "練習記録",
    subtitle: "毎日の成長を記録しよう。",
    icon: CalendarDays,
    color: "bg-[#F9EDE3]",
    iconColor: "text-[#C58E69]",
  },
  {
    id: "setlist",
    title: "セットリスト",
    subtitle: "ライブの曲順を整理しよう。",
    icon: ListMusic,
    color: "bg-[#E7F0EB]",
    iconColor: "text-[#739B83]",
  },
  {
    id: "live",
    title: "ライブ準備",
    subtitle: "持ち物や機材をチェック。",
    icon: ClipboardCheck,
    color: "bg-[#F8EAF0]",
    iconColor: "text-[#C27E9B]",
  },
];

export default function Home() {
  const [active, setActive] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);

  const currentPage = navigation.find(
    (item) => item.id === active
  );

  const supabase = createClient();
const router = useRouter();

const [checkingAuth, setCheckingAuth] = useState(true);
const [userEmail, setUserEmail] = useState("");
const [songCount, setSongCount] = useState<number | null>(null);
const [practiceMinutes, setPracticeMinutes] = useState<number | null>(null);
const [userId, setUserId] = useState("");
const [username, setUsername] = useState("");
const [usernameInput, setUsernameInput] = useState("");
const [showUsernameModal, setShowUsernameModal] = useState(false);
const [usernameModalMode, setUsernameModalMode] = useState<"register" | "edit">("register");
const [usernameError, setUsernameError] = useState("");
const [savingUsername, setSavingUsername] = useState(false);

useEffect(() => {
  let mounted = true;

  const checkSession = async () => {
    const { data } = await supabase.auth.getSession();

    if (!mounted) return;

    if (!data.session) {
      router.replace("/login");
      return;
    }

    setUserEmail(data.session.user.email ?? "");
    setCheckingAuth(false);
  };

  void checkSession();

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    if (!mounted) return;

    if (!session) {
      router.replace("/login");
    } else {
      setUserEmail(session.user.email ?? "");
      setUserId(session.user.id);
      setCheckingAuth(false);
    }
  });

  return () => {
    mounted = false;
    subscription.unsubscribe();
  };
}, [router, supabase]);

useEffect(() => {
  if (!userId) return;

  const loadProfile = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("プロフィール取得エラー:", error);
      return;
    }

    const savedUsername = data?.username ?? "";

    setUsername(savedUsername);

    if (!savedUsername) {
      setUsernameModalMode("register");
      setUsernameInput("");
      setShowUsernameModal(true);
    }
  };

  void loadProfile();
}, [userId, supabase]);
// if (checkingAuth) {
//   return (
//     <div className="flex min-h-screen items-center justify-center bg-[#FBF9F8] text-[#B47D9F]">
//       ログイン情報を確認しています... ♡
//     </div>
//   );
// }
/* ホーム画面表示*/
useEffect(() => {
  if (!userEmail || active !== "home") return;

  const loadHomeStats = async () => {
    // 登録曲数
    const { count, error: songError } = await supabase
      .from("songs")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null);

    if (songError) {
      console.error("曲数の取得に失敗しました:", songError);
    } else {
      setSongCount(count ?? 0);
    }

    // 累計練習時間
    const { data, error: practiceError } = await supabase
      .from("practice_logs")
      .select("duration_minutes");

    if (practiceError) {
      console.error("練習時間の取得に失敗しました:", practiceError);
    } else {
      const total = (data ?? []).reduce(
        (sum, log) => sum + (Number(log.duration_minutes) || 0),
        0
      );

      setPracticeMinutes(total);
    }
  };

  void loadHomeStats();
}, [active, userEmail, supabase]);

//ユーザー名変更
const handleSaveUsername = async () => {
  const trimmed = usernameInput.trim();

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(trimmed)) {
    setUsernameError(
      "ユーザー名は半角英数字と _ を使った3〜20文字にしてください。"
    );
    return;
  }

  setSavingUsername(true);
  setUsernameError("");

  const { error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: userId,
        username: trimmed,
      },
      { onConflict: "id" }
    );

  if (error) {
    if (error.code === "23505") {
      setUsernameError("このユーザー名はすでに使われています。");
    } else {
      setUsernameError("保存に失敗しました。もう一度お試しください。");
      console.error(error);
    }

    setSavingUsername(false);
    return;
  }

  setUsername(trimmed);
  setShowUsernameModal(false);
  setSavingUsername(false);
};

/* ログアウト認証*/
const handleLogout = async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    alert("ログアウトに失敗しました。");
    return;
  }

  router.replace("/login");
  router.refresh();
};

  return (
    <main className="min-h-screen bg-[#FBF9F8] text-[#51434D]">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">

        {/* サイドバー */}
        <aside className="hidden w-[250px] shrink-0 border-r border-[#EEE7EA] bg-white px-6 py-8 md:flex md:flex-col">

          <div className="mb-12">
            <h1 className="text-2xl font-bold tracking-tight">
              mellow<span className="text-[#C38BAF]">.</span>
            </h1>
            <p className="mt-1 text-xs tracking-[0.2em] text-[#AE9DA7]">
              DRUM COMPANION ♡
            </p>
          </div>

          <p className="mb-4 text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
            メニュー
          </p>

          <nav className="space-y-2">
            {navigation.map((item) => {
              const Icon = item.icon;
              const selected = active === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => setActive(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
                    selected
                      ? "bg-[#F6EAF1] font-semibold text-[#AC7194]"
                      : "text-[#95858E] hover:bg-[#FAF5F7]"
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-2xl bg-[#F8F0F4] p-4">
            <Heart size={18} className="mb-3 text-[#C38BAF]" />
            <p className="text-sm font-semibold">
              今日もいいビートを！♡
            </p>
            <p className="mt-1 text-xs leading-5 text-[#A58D9B]">
              少しずつの練習が、大きな成長につながる。
            </p>
          </div>
        </aside>

        {/* メインコンテンツ */}
        <section className="min-w-0 flex-1 px-5 pb-28 pt-6 sm:px-8 md:px-10 md:pb-10 md:pt-10">

          {/* ヘッダー */}
          <header className="mb-10 flex items-center justify-between">

            <div className="md:hidden">
              <h1 className="text-2xl font-bold">
                mellow<span className="text-[#C38BAF]">.</span>
              </h1>
              <p className="text-[10px] tracking-[0.2em] text-[#AE9DA7]">
                DRUM COMPANION ♡
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-full bg-white px-4 py-2 text-xs text-[#AD7898] shadow-sm hover:bg-[#F8F0F4]"
            >
              ログアウト
            </button>

            <button
              onClick={() => {
                setUsernameModalMode("edit");
                setUsernameInput(username);
                setUsernameError("");
                setShowUsernameModal(true);
              }}
              className="flex max-w-[130px] items-center gap-1 rounded-full bg-white px-3 py-2 text-xs text-[#AD7898] shadow-sm hover:bg-[#F8F0F4] sm:max-w-none sm:gap-2 sm:px-4"
            >
              <span className="truncate">
                {username || "ユーザー名"}
              </span>
              <Pencil size={13} className="shrink-0" />
            </button>

            <div className="hidden md:block">
              <p className="text-xs tracking-widest text-[#B19FAA]">
                あなたのドラムスペース
              </p>
              <h2 className="mt-2 text-2xl font-semibold">
                {active === "home"
                  ? "今日も楽しくドラム練習。"
                  : currentPage?.label}
              </h2>
            </div>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-full bg-white p-3 shadow-sm md:hidden"
              aria-label="メニューを開く"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <div className="hidden items-center gap-2 rounded-full bg-white px-4 py-2 text-xs text-[#A28D99] shadow-sm md:flex">
              <Sparkles size={15} className="text-[#C38BAF]" />
              今日も楽しく練習しよう
            </div>
          </header>

          {/* スマホ用メニュー */}
          {menuOpen && (
            <nav className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-white p-3 shadow-sm md:hidden">
              {navigation.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActive(item.id);
                      setMenuOpen(false);
                    }}
                    className={`flex items-center gap-2 rounded-xl p-3 text-sm ${
                      active === item.id
                        ? "bg-[#F6EAF1] text-[#AC7194]"
                        : "text-[#95858E]"
                    }`}
                  >
                    <Icon size={17} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {active === "home" ? (
            <>
              {/* ウェルカムカード */}
              <div className="relative mb-8 overflow-hidden rounded-[28px] bg-[#F5EAF0] p-7 sm:p-10">

                <div className="relative z-10 max-w-lg">
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-xs text-[#AB7B96]">
                    <Sparkles size={13} />
                    音楽を楽しむあなたのために
                  </div>

                  <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                    今日も楽しく、<br />
                    いいビートを。
                  </h2>

                  <p className="mt-4 text-sm leading-6 text-[#9F8795]">
                    自分のペースで、一歩ずつ。<br className="hidden sm:block" />
                    今日も最高のリズムを見つけよう。
                  </p>
                </div>

                <div className="pointer-events-none absolute -right-5 -top-8 opacity-20">
                  <Drum size={210} strokeWidth={0.7} />
                </div>

                <div className="absolute bottom-5 right-7 text-3xl text-[#C38BAF] opacity-60">
                  ♡
                </div>
              </div>

              {/* ステータスカード */}
              <div className="mb-10 grid grid-cols-2 gap-4 sm:grid-cols-3">

                <div className="rounded-2xl border border-[#F0E9EC] bg-white p-5">
                  <Clock3 size={19} className="mb-4 text-[#C38BAF]" />
                  <p className="text-2xl font-semibold">
                    {practiceMinutes === null
                      ? "--"
                      : `${Math.floor(practiceMinutes / 60)}時間${practiceMinutes % 60}分`}
                  </p>
                  <p className="mt-1 text-xs text-[#AE9DA7]">
                    練習時間
                  </p>
                </div>

                <div className="rounded-2xl border border-[#F0E9EC] bg-white p-5">
                  <Music2 size={19} className="mb-4 text-[#9384C5]" />
                  <p className="text-2xl font-semibold">
                    {songCount === null ? "--" : songCount}
                  </p>
                  <p className="mt-1 text-xs text-[#AE9DA7]">
                    登録曲数
                  </p>
                </div>

                <div className="col-span-2 rounded-2xl border border-[#F0E9EC] bg-white p-5 sm:col-span-1">
                  <Heart size={19} className="mb-4 text-[#C38BAF]" />
                  <p className="text-2xl font-semibold">♡</p>
                  <p className="mt-1 text-xs text-[#AE9DA7]">
                    今日も練習を続けよう
                  </p>
                </div>
              </div>

              {/* 機能一覧 */}
              <div className="mb-5 flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
                    EXPLORE
                  </p>
                  <h3 className="mt-2 text-xl font-semibold">
                    ドラムツール
                  </h3>
                </div>

                <span className="text-xs text-[#B19FAA]">
                  ドラマーのために ♡
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

                {features.map((feature) => {
                  const Icon = feature.icon;

                  return (
                    <button
                      key={feature.id}
                      onClick={() => setActive(feature.id)}
                      className="group flex items-center gap-4 rounded-2xl border border-[#F0E9EC] bg-white p-5 text-left transition hover:-translate-y-1 hover:shadow-md"
                    >
                      <div className={`rounded-2xl p-4 ${feature.color}`}>
                        <Icon
                          size={23}
                          className={feature.iconColor}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="font-semibold">
                          {feature.title}
                        </h4>
                        <p className="mt-1 text-xs text-[#AA9AA3]">
                          {feature.subtitle}
                        </p>
                      </div>

                      <ChevronRight
                        size={18}
                        className="text-[#CBBBC4] transition group-hover:translate-x-1"
                      />
                    </button>
                  );
                })}

              </div>

              {/* フッター */}
              <div className="mt-12 text-center text-xs tracking-wide text-[#C0B1B9]">
                音楽への愛を込めて ♡
              </div>
            </>
          /* メトロノームページに遷移*/
          ) : active === "metronome" ? (
            <Metronome />
          /* セットリストページに遷移*/
          ) : active === "songs" ? (
            <MySongs />
          /* 練習時間ページに遷移*/
          ) : active === "practice" ? (
            <PracticeLogs />
          /* セットリストページに遷移*/
          ) : active === "setlist" ? (
            <Setlists />
          ) : active === "live" ? (
            <LivePreparation />
          ) : (
            /* 各機能の仮画面 */
            <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-[28px] border border-[#F0E9EC] bg-white p-8 text-center">

              <div className="mb-5 rounded-3xl bg-[#F6EAF1] p-6">
                {(() => {
                  const Icon = currentPage?.icon ?? Music2;
                  return (
                    <Icon
                      size={36}
                      className="text-[#B47D9F]"
                    />
                  );
                })()}
              </div>

              <h2 className="text-2xl font-semibold">
                {currentPage?.label}
              </h2>

              <p className="mt-3 max-w-sm text-sm leading-6 text-[#A898A1]">
                この機能は現在準備中です。<br />
                もっと便利なドラムツールにしていこう！♡
              </p>

              <button
                onClick={() => setActive("home")}
                className="mt-7 rounded-full bg-[#F5EAF0] px-6 py-3 text-sm font-semibold text-[#AC7194] transition hover:bg-[#EFDFE9]"
              >
                ホームに戻る
              </button>
            </div>
          )}

        </section>
      </div>

      {showUsernameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#51434D]/40 px-5 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-[28px] bg-white p-7 shadow-xl">

            <div className="mb-5 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5EAF0]">
                <Heart size={25} className="text-[#C38BAF]" />
              </div>

              <h2 className="text-xl font-semibold">
                {usernameModalMode === "register"
                  ? "はじめまして ♡"
                  : "ユーザー名の変更"}
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#A898A1]">
                {usernameModalMode === "register"
                  ? "あなたのユーザー名を決めてね。"
                  : "新しいユーザー名を入力してね。"}
              </p>
            </div>

            <label className="mb-2 block text-sm font-medium">
              ユーザー名
            </label>

            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              maxLength={20}
              placeholder="例：sakura_drums"
              className="w-full rounded-xl border border-[#EEE7EA] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
            />

            <p className="mt-2 text-xs text-[#B19FAA]">
              半角英数字と _ が使えます（3〜20文字）
            </p>

            {usernameError && (
              <p className="mt-3 rounded-xl bg-[#F8F0F4] p-3 text-xs leading-5 text-[#A16F8D]">
                {usernameError}
              </p>
            )}

            <button
              onClick={handleSaveUsername}
              disabled={savingUsername}
              className="mt-6 w-full rounded-xl bg-[#C38BAF] py-3.5 text-sm font-semibold text-white transition hover:bg-[#AE7799] disabled:opacity-50"
            >
              {savingUsername
                ? "保存中..."
                : usernameModalMode === "register"
                  ? "ユーザー名を登録する"
                  : "変更を保存する"}
            </button>

            {usernameModalMode === "edit" && (
              <button
                onClick={() => setShowUsernameModal(false)}
                className="mt-3 w-full py-2 text-sm text-[#A898A1] hover:underline"
              >
                キャンセル
              </button>
            )}

          </div>
        </div>
      )}

      {/* スマホ用ボトムナビゲーション */}
      <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#EEE7EA] bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 backdrop-blur md:hidden">

        <div className="mx-auto flex max-w-lg justify-around">

          {navigation.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const selected = active === item.id;

            return (
              <button
                key={item.id}
                onClick={() => setActive(item.id)}
                className={`flex min-w-0 flex-col items-center gap-1 px-2 py-2 text-[10px] ${
                  selected
                    ? "text-[#B47D9F]"
                    : "text-[#B8A9B1]"
                }`}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}

        </div>
      </nav>
    </main>
  );
}
