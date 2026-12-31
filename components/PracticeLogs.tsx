
"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  Clock3,
  CalendarDays,
  Music2,
  X,
  Save,
  NotebookPen,
  Target,
  Pencil,
  CheckCircle2,
  Flag,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Song = {
  id: string;
  title: string;
  artist: string | null;
};

type PracticeLog = {
  id: string;
  song_id: string | null;
  song_title: string | null;
  duration_minutes: number;
  practice_date: string;
  content: string | null;
  reflection: string | null;
  created_at: string;
};

type PracticeGoal = {
  id: string;
  title: string;
  description: string | null;
  goal_type: "free" | "numeric";
  target_value: number | null;
  current_value: number | null;
  unit: string | null;
  deadline: string | null;
  is_completed: boolean;
  created_at: string;
};

export default function PracticeLogs() {
  const supabase = createClient();

  const [logs, setLogs] = useState<PracticeLog[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [goals, setGoals] = useState<PracticeGoal[]>([]);
  const [loading, setLoading] = useState(true);
  // カレンダー表示用
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(
    new Date().toLocaleDateString("sv-SE")
  );

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);

  const today = new Date().toLocaleDateString("sv-SE");

  // 練習記録フォーム
  const [songId, setSongId] = useState("");
  const [duration, setDuration] = useState("60");
  const [practiceDate, setPracticeDate] = useState(today);
  const [content, setContent] = useState("");
  const [reflection, setReflection] = useState("");

  // 目標フォーム
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [goalType, setGoalType] = useState<"free" | "numeric">("free");
  const [targetValue, setTargetValue] = useState("");
  const [currentValue, setCurrentValue] = useState("0");
  const [goalUnit, setGoalUnit] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");

  /* モーダル表示*/
  const [deletedGoals, setDeletedGoals] = useState<PracticeGoal[]>([]);
  const [showDeletedGoals, setShowDeletedGoals] = useState(false);
  const [selectedDeletedGoal, setSelectedDeletedGoal] =
    useState<PracticeGoal | null>(null);

  const loadData = async () => {
    setLoading(true);

    const [logsResult, songsResult, goalsResult] = await Promise.all([
      supabase
        .from("practice_logs")
        .select("*")
        .order("practice_date", { ascending: false })
        .order("created_at", { ascending: false }),

      supabase
        .from("songs")
        .select("id, title, artist")
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),

      supabase
        .from("practice_goals")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);

    if (logsResult.error) {
      console.error("練習記録の取得エラー:", logsResult.error);
      alert("練習記録を読み込めませんでした。");
    } else {
      setLogs(logsResult.data ?? []);
    }

    if (songsResult.error) {
      console.error("曲の取得エラー:", songsResult.error);
    } else {
      setSongs(songsResult.data ?? []);
    }

    if (goalsResult.error) {
      console.error("目標の取得エラー:", goalsResult.error);
      alert("練習目標を読み込めませんでした。");
    } else {
      setGoals(goalsResult.data ?? []);
    }

    setLoading(false);

    const {
        data: deletedGoalsData,
        error: deletedGoalsError,
      } = await supabase
        .from("practice_goals")
        .select("*")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false });
      
      if (deletedGoalsError) {
        console.error("削除済み目標の取得に失敗しました:", deletedGoalsError);
      } else {
        setDeletedGoals((deletedGoalsData ?? []) as PracticeGoal[]);
      }
  };

  useEffect(() => {
    void loadData();
  }, []);

  // 練習記録を保存
  const handleSave = async () => {
    const minutes = Number(duration);

    if (!duration || !Number.isInteger(minutes) || minutes <= 0) {
      alert("練習時間を正しく入力してね。");
      return;
    }

    if (!practiceDate) {
      alert("練習日を選択してね。");
      return;
    }

    setSaving(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      alert("ログイン情報を確認できませんでした。");
      setSaving(false);
      return;
    }

    const selectedSong = songs.find((song) => song.id === songId);

    const { error } = await supabase.from("practice_logs").insert({
      user_id: user.id,
      song_id: songId || null,
      song_title: selectedSong?.title ?? null,
      duration_minutes: minutes,
      practice_date: practiceDate,
      content: content.trim() || null,
      reflection: reflection.trim() || null,
    });

    if (error) {
      console.error("保存エラー:", error);
      alert("保存に失敗しました。Supabaseの設定を確認してね。");
      setSaving(false);
      return;
    }

    setSongId("");
    setDuration("60");
    setPracticeDate(today);
    setContent("");
    setReflection("");
    setShowForm(false);
    setSaving(false);

    await loadData();
  };

  // 練習記録を削除
  const handleDelete = async (id: string) => {
    if (!window.confirm("この練習記録を削除しますか？")) return;

    const { error } = await supabase
      .from("practice_logs")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("削除エラー:", error);
      alert("削除に失敗しました。");
      return;
    }

    await loadData();
  };

  // 目標フォームを初期化
  const resetGoalForm = () => {
    setGoalTitle("");
    setGoalDescription("");
    setGoalType("free");
    setTargetValue("");
    setCurrentValue("0");
    setGoalUnit("");
    setGoalDeadline("");
    setEditingGoalId(null);
    setShowGoalForm(false);
  };

  // 目標の編集を開始
  const handleEditGoal = (goal: PracticeGoal) => {
    setEditingGoalId(goal.id);
    setGoalTitle(goal.title);
    setGoalDescription(goal.description ?? "");
    setGoalType(goal.goal_type);
    setTargetValue(
      goal.goal_type === "numeric"
        ? String(goal.target_value ?? "")
        : ""
    );
    setCurrentValue(String(goal.current_value ?? 0));
    setGoalUnit(goal.goal_type === "numeric" ? goal.unit ?? "" : "");
    setGoalDeadline(goal.deadline ?? "");
    setShowGoalForm(true);
  };

  // 目標を追加・更新
  const handleSaveGoal = async () => {
    if (!goalTitle.trim()) {
      alert("目標の名前を入力してね。");
      return;
    }

    const current = Number(currentValue);

    if (!Number.isFinite(current) || current < 0) {
      alert("現在の進捗を正しく入力してね。");
      return;
    }

    let target: number;
    let unit: string;

    if (goalType === "numeric") {
      target = Number(targetValue);

      if (!targetValue || !Number.isFinite(target) || target <= 0) {
        alert("目標にする数値を正しく入力してね。");
        return;
      }

      if (current > target) {
        alert("現在の数値は目標値以下にしてね。");
        return;
      }

      unit = goalUnit.trim();
    } else {
      target = 100;
      unit = "%";

      if (current > 100) {
        alert("自由目標の進捗率は100%以下にしてね。");
        return;
      }
    }

    setSavingGoal(true);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      alert("ログイン情報を確認できませんでした。");
      setSavingGoal(false);
      return;
    }

    const goalData = {
      title: goalTitle.trim(),
      description: goalDescription.trim() || null,
      goal_type: goalType,
      target_value: target,
      current_value: current,
      unit: unit || null,
      deadline: goalDeadline || null,
      updated_at: new Date().toISOString(),
    };

    const result = editingGoalId
      ? await supabase
          .from("practice_goals")
          .update(goalData)
          .eq("id", editingGoalId)
      : await supabase.from("practice_goals").insert({
          ...goalData,
          user_id: user.id,
        });

    if (result.error) {
      console.error("目標の保存エラー:", result.error);
      alert("目標を保存できませんでした。Supabaseの設定を確認してね。");
      setSavingGoal(false);
      return;
    }

    setSavingGoal(false);
    resetGoalForm();
    await loadData();
  };

  // 目標の達成状態を切り替え
  const handleToggleComplete = async (goal: PracticeGoal) => {
    const { error } = await supabase
      .from("practice_goals")
      .update({
        is_completed: !goal.is_completed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", goal.id);

    if (error) {
      console.error("目標の更新エラー:", error);
      alert("目標の状態を更新できませんでした。");
      return;
    }

    await loadData();
  };

  // 目標を削除
  const handleDeleteGoal = async (id: string) => {
    if (!window.confirm("この練習目標を削除しますか？")) return;

    const { error } = await supabase
      .from("practice_goals")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      console.error("目標の削除エラー:", error);
      alert("目標を削除できませんでした。");
      return;
    }

    await loadData();
  };

  const formatDate = (date: string) => {
    const [year, month, day] = date.split("-");
    return `${year}年${Number(month)}月${Number(day)}日`;
  };

  const getProgress = (goal: PracticeGoal) => {
    if (!goal.target_value || goal.target_value <= 0) return 0;

    return Math.min(
      100,
      Math.max(
        0,
        Math.round(
          ((goal.current_value ?? 0) / goal.target_value) * 100
        )
      )
    );
  };

  const totalMinutes = logs.reduce(
    (total, log) => total + (log.duration_minutes || 0),
    0
  );

  const activeGoals = goals.filter((goal) => !goal.is_completed);
  const completedGoals = goals.filter((goal) => goal.is_completed);


  // カレンダー表示用データ
  const calendarYear = calendarMonth.getFullYear();
  const calendarMonthIndex = calendarMonth.getMonth();

  const firstDayOfMonth = new Date(
    calendarYear,
    calendarMonthIndex,
    1
  ).getDay();

  const daysInMonth = new Date(
    calendarYear,
    calendarMonthIndex + 1,
    0
  ).getDate();

  const calendarCells = [
    ...Array(firstDayOfMonth).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  while (calendarCells.length % 7 !== 0) {
    calendarCells.push(null);
  }

  const monthPrefix = `${calendarYear}-${String(calendarMonthIndex + 1).padStart(2, "0")}`;

  const monthLogs = logs.filter((log) =>
    log.practice_date.startsWith(monthPrefix)
  );

  const selectedLogs = logs.filter(
    (log) => log.practice_date === selectedDate
  );

  const monthTotalMinutes = monthLogs.reduce(
    (total, log) => total + (log.duration_minutes || 0),
    0
  );

  const monthPracticeDays = new Set(
    monthLogs.map((log) => log.practice_date)
  ).size;

  const getDateKey = (day: number) =>
    `${monthPrefix}-${String(day).padStart(2, "0")}`;


  return (
    <div className="space-y-7">
      {/* タイトル */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
            PRACTICE DIARY
          </p>
          <h2 className="mt-2 text-2xl font-semibold">練習記録</h2>
          <p className="mt-2 text-sm text-[#AE9DA7]">
            今日の努力を、ひとつずつ残そう。♡
          </p>
        </div>

        <button
          onClick={() => setShowForm(true)}
          className="flex shrink-0 items-center gap-2 rounded-full bg-[#C38BAF] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B47D9F]"
        >
          <Plus size={17} />
          記録する
        </button>
      </div>

      {/* 集計カード */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#F0E9EC] bg-white p-5">
          <NotebookPen size={19} className="mb-3 text-[#C38BAF]" />
          <p className="text-2xl font-semibold">{logs.length}</p>
          <p className="mt-1 text-xs text-[#AE9DA7]">練習した回数</p>
        </div>

        <div className="rounded-2xl border border-[#F0E9EC] bg-white p-5">
          <Clock3 size={19} className="mb-3 text-[#9384C5]" />
          <p className="text-2xl font-semibold">
            {Math.floor(totalMinutes / 60)}
            <span className="ml-1 text-sm font-normal">時間</span>
            {totalMinutes % 60}
            <span className="ml-1 text-sm font-normal">分</span>
          </p>
          <p className="mt-1 text-xs text-[#AE9DA7]">累計練習時間</p>
        </div>
      </div>

      {/* 練習目標 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
              MY GOALS
            </p>
            <h3 className="mt-1 flex items-center gap-2 text-lg font-semibold">
              <Target size={20} className="text-[#C38BAF]" />
              練習目標
            </h3>
          </div>

          <button
            onClick={() => {
              resetGoalForm();
              setShowGoalForm(true);
            }}
            className="flex items-center gap-1.5 rounded-full bg-[#F7EFF4] px-4 py-2.5 text-sm font-semibold text-[#B47D9F] transition hover:bg-[#F1E4EC]"
          >
            <Plus size={16} />
            目標を追加
          </button>
        </div>

        <div className="flex justify-end mb-4">
            <button
                onClick={() => setShowDeletedGoals(true)}
                className="rounded-full border border-pink-200 px-4 py-2 text-sm text-pink-600 hover:bg-pink-50"
            >
                削除済みの目標を見る（{deletedGoals.length}）
            </button>
        </div>

        {/* 目標入力フォーム */}
        {showGoalForm && (
          <div className="rounded-3xl border border-[#EEDFE8] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <h4 className="font-semibold">
                {editingGoalId ? "目標を編集" : "新しい練習目標"}
              </h4>
              <button
                onClick={resetGoalForm}
                className="rounded-full p-2 text-[#AE9DA7] hover:bg-[#FAF5F7]"
                aria-label="閉じる"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  目標の種類
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGoalType("free")}
                    className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                      goalType === "free"
                        ? "border-[#C38BAF] bg-[#FBF3F8] text-[#A86F91]"
                        : "border-[#EEE7EA] bg-[#FBF9F8] text-[#9B8B94]"
                    }`}
                  >
                    自由な目標
                  </button>
                  <button
                    type="button"
                    onClick={() => setGoalType("numeric")}
                    className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                      goalType === "numeric"
                        ? "border-[#9384C5] bg-[#F7F5FC] text-[#8272B8]"
                        : "border-[#EEE7EA] bg-[#FBF9F8] text-[#9B8B94]"
                    }`}
                  >
                    数値目標
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  目標の名前
                </label>
                <input
                  type="text"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder={
                    goalType === "free"
                      ? "例：好きな曲を1曲フルで叩けるようになる"
                      : "例：BPM 120を安定させる"
                  }
                  className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
                />
              </div>

              {goalType === "numeric" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      目標の数値
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={targetValue}
                      onChange={(e) => setTargetValue(e.target.value)}
                      placeholder="例：120"
                      className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      単位
                    </label>
                    <input
                      type="text"
                      value={goalUnit}
                      onChange={(e) => setGoalUnit(e.target.value)}
                      placeholder="例：BPM、回、時間"
                      className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
                    />
                  </div>
                </div>
              ) : null}

              <div>
                <label className="mb-2 block text-sm font-medium">
                  {goalType === "free" ? "現在の進捗（%）" : "現在の数値"}
                </label>
                <input
                  type="number"
                  min="0"
                  max={goalType === "free" ? "100" : undefined}
                  step="any"
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
                />
                <p className="mt-1 text-xs text-[#AE9DA7]">
                  {goalType === "free"
                    ? "自由目標は、自分で進捗率を更新できるよ。"
                    : "今できている数値を入力してね。"}
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  目標の説明（任意）
                </label>
                <textarea
                  value={goalDescription}
                  onChange={(e) => setGoalDescription(e.target.value)}
                  rows={2}
                  placeholder="目標についてのメモ"
                  className="w-full resize-none rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  目標の期限（任意）
                </label>
                <input
                  type="date"
                  value={goalDeadline}
                  onChange={(e) => setGoalDeadline(e.target.value)}
                  className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
                />
              </div>

              <button
                onClick={handleSaveGoal}
                disabled={savingGoal}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C38BAF] py-3.5 text-sm font-semibold text-white transition hover:bg-[#B47D9F] disabled:opacity-50"
              >
                <Save size={17} />
                {savingGoal
                  ? "保存中..."
                  : editingGoalId
                    ? "変更を保存する"
                    : "目標を保存する"}
              </button>
            </div>
          </div>
        )}

        {/* 挑戦中の目標 */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#796873]">
              <Flag size={15} className="mr-1 inline text-[#C38BAF]" />
              挑戦中の目標
            </h4>
            <span className="text-xs text-[#AE9DA7]">
              {activeGoals.length} 件
            </span>
          </div>

          {activeGoals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E8DDE3] bg-white p-7 text-center">
              <Target size={27} className="mx-auto mb-3 text-[#C38BAF]" />
              <p className="text-sm font-medium">
                まだ挑戦中の目標がありません
              </p>
              <p className="mt-1 text-xs text-[#AE9DA7]">
                小さな目標から登録してみよう！♡
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeGoals.map((goal) => {
                const progress = getProgress(goal);

                return (
                  <div
                    key={goal.id}
                    className="rounded-2xl border border-[#F0E9EC] bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h5 className="font-semibold leading-6">
                          {goal.title}
                        </h5>
                        {goal.description && (
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#9B8994]">
                            {goal.description}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => handleEditGoal(goal)}
                          className="rounded-full p-2 text-[#B49AAF] transition hover:bg-[#F8F1F6]"
                          aria-label="目標を編集"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteGoal(goal.id)}
                          className="rounded-full p-2 text-[#C5AAB8] transition hover:bg-[#FBEFF3] hover:text-[#C27E9B]"
                          aria-label="目標を削除"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-2">
                      <span className="text-xs text-[#AE9DA7]">
                        {goal.goal_type === "free"
                          ? "達成度"
                          : "現在の進捗"}
                      </span>
                      <span className="text-sm font-semibold text-[#A97898]">
                        {goal.goal_type === "free"
                          ? `${progress}%`
                          : `${goal.current_value ?? 0} / ${goal.target_value} ${goal.unit ?? ""}`}
                      </span>
                    </div>

                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F4EDF1]">
                      <div
                        className="h-full rounded-full bg-[#C38BAF] transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      {goal.deadline ? (
                        <span className="flex items-center gap-1 text-xs text-[#AE9DA7]">
                          <CalendarDays size={13} />
                          期限：{formatDate(goal.deadline)}
                        </span>
                      ) : (
                        <span className="text-xs text-[#C0B2BA]">
                          期限なし
                        </span>
                      )}

                      <button
                        onClick={() => handleToggleComplete(goal)}
                        className="flex items-center gap-1.5 rounded-full bg-[#F5F1FA] px-3 py-2 text-xs font-semibold text-[#8878B8] transition hover:bg-[#EDE7F7]"
                      >
                        <CheckCircle2 size={14} />
                        達成にする
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 達成済みの目標 */}
        {completedGoals.length > 0 && (
          <div>
            <h4 className="mb-3 text-sm font-semibold text-[#796873]">
              <CheckCircle2 size={15} className="mr-1 inline text-[#9384C5]" />
              達成した目標
              <span className="ml-2 text-xs font-normal text-[#AE9DA7]">
                {completedGoals.length} 件
              </span>
            </h4>

            <div className="space-y-3">
              {completedGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#EEEAF5] bg-[#FBFAFD] p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        size={16}
                        className="shrink-0 text-[#9384C5]"
                      />
                      <h5 className="font-semibold text-[#8272A8]">
                        {goal.title}
                      </h5>
                    </div>
                    {goal.description && (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-[#A69BB8]">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => handleToggleComplete(goal)}
                      className="rounded-full p-2 text-[#9384C5] transition hover:bg-[#F0ECF8]"
                      aria-label="未達成に戻す"
                      title="未達成に戻す"
                    >
                      <Target size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteGoal(goal.id)}
                      className="rounded-full p-2 text-[#C5AAB8] transition hover:bg-[#FBEFF3] hover:text-[#C27E9B]"
                      aria-label="目標を削除"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 練習記録フォーム */}
      {showForm && (
        <div className="rounded-3xl border border-[#F0E9EC] bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-lg font-semibold">新しい練習記録</h3>
            <button
              onClick={() => setShowForm(false)}
              className="rounded-full p-2 text-[#AE9DA7] hover:bg-[#FAF5F7]"
              aria-label="閉じる"
            >
              <X size={20} />
            </button>
          </div>

          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                練習日
              </label>
              <input
                type="date"
                value={practiceDate}
                onChange={(e) => setPracticeDate(e.target.value)}
                className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                練習した曲
              </label>
              <select
                value={songId}
                onChange={(e) => setSongId(e.target.value)}
                className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              >
                <option value="">曲を選択しない</option>
                {songs.map((song) => (
                  <option key={song.id} value={song.id}>
                    {song.title}
                    {song.artist ? ` / ${song.artist}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                練習時間（分）
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="例：60"
                className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                練習内容
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                placeholder="例：サビのフィルイン、8ビートの練習"
                className="w-full resize-none rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                振り返り・気づいたこと
              </label>
              <textarea
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                rows={3}
                placeholder="例：前よりテンポをキープできた！"
                className="w-full resize-none rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C38BAF] py-3.5 text-sm font-semibold text-white transition hover:bg-[#B47D9F] disabled:opacity-50"
            >
              <Save size={17} />
              {saving ? "保存中..." : "練習記録を保存する"}
            </button>
          </div>
        </div>
      )}

      
      {/* 練習カレンダー */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
              PRACTICE CALENDAR
            </p>
            <h3 className="mt-1 text-lg font-semibold">
              これまでの練習
            </h3>
          </div>
          <span className="text-xs text-[#AE9DA7]">
            {logs.length} 件
          </span>
        </div>

        {/* 月間まとめ */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#FBF3F8] p-4">
            <p className="text-xs text-[#AE9DA7]">練習した日数</p>
            <p className="mt-1 text-xl font-semibold text-[#B47D9F]">
              {monthPracticeDays}
              <span className="ml-1 text-xs font-normal">日</span>
            </p>
          </div>
          <div className="rounded-2xl bg-[#F7F4FC] p-4">
            <p className="text-xs text-[#A69BB8]">今月の練習時間</p>
            <p className="mt-1 text-xl font-semibold text-[#9384C5]">
              {Math.floor(monthTotalMinutes / 60)}
              <span className="mx-1 text-xs font-normal">時間</span>
              {monthTotalMinutes % 60}
              <span className="ml-1 text-xs font-normal">分</span>
            </p>
          </div>
        </div>

        {/* カレンダー本体 */}
        <div className="rounded-3xl border border-[#F0E9EC] bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex items-center justify-between">
            <button
              onClick={() =>
                setCalendarMonth(
                  new Date(calendarYear, calendarMonthIndex - 1, 1)
                )
              }
              className="rounded-full p-2 text-[#B47D9F] hover:bg-[#FBF3F8]"
              aria-label="前の月"
            >
              <span className="text-xl">‹</span>
            </button>

            <h4 className="text-lg font-semibold text-[#796873]">
              {calendarYear}年 {calendarMonthIndex + 1}月
            </h4>

            <button
              onClick={() =>
                setCalendarMonth(
                  new Date(calendarYear, calendarMonthIndex + 1, 1)
                )
              }
              className="rounded-full p-2 text-[#B47D9F] hover:bg-[#FBF3F8]"
              aria-label="次の月"
            >
              <span className="text-xl">›</span>
            </button>
          </div>

          <div className="mb-2 grid grid-cols-7">
            {["日", "月", "火", "水", "木", "金", "土"].map((day) => (
              <div
                key={day}
                className="py-2 text-center text-xs font-semibold text-[#AE9DA7]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-2">
            {calendarCells.map((day, index) => {
              if (day === null) {
                return <div key={`empty-${index}`} />;
              }

              const dateKey = getDateKey(day);
              const dayLogs = logs.filter(
                (log) => log.practice_date === dateKey
              );
              const hasPractice = dayLogs.length > 0;
              const isSelected = selectedDate === dateKey;
              const isToday = today === dateKey;

              return (
                <button
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  className={`flex min-h-12 flex-col items-center justify-center rounded-xl transition ${
                    isSelected
                      ? "bg-[#C38BAF] text-white"
                      : hasPractice
                        ? "bg-[#FBF0F6] text-[#B47D9F]"
                        : "text-[#796873] hover:bg-[#FAF5F7]"
                  }`}
                >
                  <span className={`text-sm ${
                    isToday && !isSelected ? "font-bold underline" : ""
                  }`}>
                    {day}
                  </span>

                  {hasPractice && (
                    <span
                      className={`mt-1 h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-white" : "bg-[#D98FB5]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center gap-2 text-xs text-[#AE9DA7]">
            <span className="h-2 w-2 rounded-full bg-[#D98FB5]" />
            練習した日
          </div>
        </div>

        {/* 選択した日の練習記録 */}
        <div className="space-y-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.15em] text-[#B9AAB2]">
              DAILY RECORD
            </p>
            <h4 className="mt-1 text-base font-semibold text-[#796873]">
              {formatDate(selectedDate)}
            </h4>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#AE9DA7]">
              読み込み中...
            </div>
          ) : selectedLogs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E8DDE3] bg-white p-8 text-center">
              <Music2
                size={28}
                className="mx-auto mb-3 text-[#C38BAF]"
              />
              <p className="text-sm font-medium">
                この日の練習記録はありません
              </p>
              <p className="mt-1 text-xs text-[#AE9DA7]">
                練習したら記録を残してみよう！♡
              </p>
            </div>
          ) : (
            selectedLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl border border-[#F0E9EC] bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h5 className="font-semibold">
                      {log.song_title || "フリープラクティス"}
                    </h5>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-[#B18DA3]">
                      <Clock3 size={14} />
                      {log.duration_minutes} 分
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(log.id)}
                    className="rounded-full p-2 text-[#C5AAB8] transition hover:bg-[#FBEFF3] hover:text-[#C27E9B]"
                    aria-label="練習記録を削除"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>

                {log.content && (
                  <div className="mt-4 rounded-xl bg-[#FBF8FA] p-4">
                    <p className="mb-1 text-xs font-semibold text-[#B47D9F]">
                      練習内容
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-[#796873]">
                      {log.content}
                    </p>
                  </div>
                )}

                {log.reflection && (
                  <div className="mt-3 rounded-xl bg-[#F7F4FC] p-4">
                    <p className="mb-1 text-xs font-semibold text-[#9384C5]">
                      振り返り
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-[#796873]">
                      {log.reflection}
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

    {/* 削除済み目標のモーダル */}
    {showDeletedGoals && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800">
            削除済みの目標
            </h2>
            <button
            onClick={() => setShowDeletedGoals(false)}
            className="rounded-full px-3 py-1 text-gray-500 hover:bg-gray-100"
            >
            ✕
            </button>
        </div>

        {deletedGoals.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">
            削除済みの目標はありません
            </p>
        ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto">
            {deletedGoals.map((goal) => (
                <button
                key={goal.id}
                onClick={() => setSelectedDeletedGoal(goal)}
                className="w-full rounded-2xl bg-pink-50 p-4 text-left hover:bg-pink-100"
                >
                <p className="font-semibold text-gray-800">
                    {goal.title}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                    {goal.description || "説明なし"}
                </p>
                </button>
            ))}
            </div>
        )}
        </div>
    </div>
    )}
    </div>
    );
}

