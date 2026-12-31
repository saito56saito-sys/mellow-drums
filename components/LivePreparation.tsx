
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  CalendarDays,
  MapPin,
  Clock3,
  Music2,
  Sparkles,
  Heart,
  Check,
  Plus,
  Trash2,
} from "lucide-react";

type LiveSetlist = {
  id: string;
  name: string;
  event_date: string | null;
  venue: string | null;
  notes: string | null;
  created_at: string;
};

type ChecklistItem = {
  id: string;
  setlist_id: string;
  category: string;
  label: string;
  is_checked: boolean;
  position: number;
};

const categories = [
  {
    id: "drums",
    label: "ドラム・機材",
    emoji: "🥁",
    items: [
      "スティック",
      "チューニングキー",
      "ペダル",
      "スネア",
      "イヤープラグ（耳栓）",
      "楽譜・セットリスト",
    ],
  },
  {
    id: "beauty",
    label: "身だしなみ",
    emoji: "🎀",
    items: [
      "メイク用品",
      "ヘアブラシ・ヘアゴム",
      "鏡",
      "汗拭きシート",
      "替えの服",
    ],
  },
  {
    id: "essentials",
    label: "いつもの必需品",
    emoji: "👜",
    items: [
      "財布",
      "スマホ",
      "モバイルバッテリー",
      "飲み物",
      "タオル",
    ],
  },
  {
    id: "emergency",
    label: "あると安心",
    emoji: "💗",
    items: [
      "絆創膏",
      "常備薬",
      "ハンカチ・ティッシュ",
    ],
  },
];

function getDaysUntil(date: string) {
  const [year, month, day] = date.split("-").map(Number);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const eventDay = new Date(year, month - 1, day);
  eventDay.setHours(0, 0, 0, 0);

  return Math.round(
    (eventDay.getTime() - today.getTime()) /
      (1000 * 60 * 60 * 24)
  );
}

function formatDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function LiveChecklist({ liveId }: { liveId: string }) {
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newCategory, setNewCategory] = useState("drums");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadItems = async () => {
      const supabase = createClient();

      setLoading(true);
      setError("");

      const { data, error } = await supabase
        .from("live_checklist_items")
        .select("id, setlist_id, category, label, is_checked, position")
        .eq("setlist_id", liveId)
        .order("position", { ascending: true });

      if (!mounted) return;

      if (error) {
        console.error("チェックリストの取得に失敗しました:", error);
        setError("持ち物リストを読み込めませんでした。");
        setLoading(false);
        return;
      }

      if (data && data.length > 0) {
        setItems(data);
        setLoading(false);
        return;
      }

      // 初回だけおすすめ項目を自動登録
      const defaults = categories.flatMap((category) =>
        category.items.map((label, index) => ({
          setlist_id: liveId,
          category: category.id,
          label,
          is_checked: false,
          position: index,
        }))
      );

      const { data: inserted, error: insertError } =
        await supabase
          .from("live_checklist_items")
          .insert(defaults)
          .select(
            "id, setlist_id, category, label, is_checked, position"
          );

      if (!mounted) return;

      if (insertError) {
        console.error("初期リストの作成に失敗しました:", insertError);
        setError("初期持ち物リストを作成できませんでした。");
      } else {
        setItems(inserted ?? []);
      }

      setLoading(false);
    };

    void loadItems();

    return () => {
      mounted = false;
    };
  }, [liveId]);

  const handleToggle = async (item: ChecklistItem) => {
    if (savingId) return;

    setSavingId(item.id);
    setError("");

    const nextChecked = !item.is_checked;
    const supabase = createClient();

    const { error } = await supabase
      .from("live_checklist_items")
      .update({ is_checked: nextChecked })
      .eq("id", item.id);

    if (error) {
      console.error("チェック状態の保存に失敗しました:", error);
      setError("チェック状態を保存できませんでした。");
    } else {
      setItems((current) =>
        current.map((currentItem) =>
          currentItem.id === item.id
            ? { ...currentItem, is_checked: nextChecked }
            : currentItem
        )
      );
    }

    setSavingId(null);
  };

  const handleAdd = async () => {
    const label = newLabel.trim();

    if (!label || adding) return;

    setAdding(true);
    setError("");

    const supabase = createClient();

    const categoryItems = items.filter(
      (item) => item.category === newCategory
    );

    const { data, error } = await supabase
      .from("live_checklist_items")
      .insert({
        setlist_id: liveId,
        category: newCategory,
        label,
        is_checked: false,
        position: categoryItems.length,
      })
      .select(
        "id, setlist_id, category, label, is_checked, position"
      )
      .single();

    if (error) {
      console.error("項目の追加に失敗しました:", error);
      setError("項目を追加できませんでした。");
    } else if (data) {
      setItems((current) => [...current, data]);
      setNewLabel("");
    }

    setAdding(false);
  };

  const handleDelete = async (item: ChecklistItem) => {
    if (!window.confirm(`「${item.label}」を削除しますか？`)) {
      return;
    }

    const supabase = createClient();

    const { error } = await supabase
      .from("live_checklist_items")
      .delete()
      .eq("id", item.id);

    if (error) {
      console.error("項目の削除に失敗しました:", error);
      setError("項目を削除できませんでした。");
    } else {
      setItems((current) =>
        current.filter((currentItem) => currentItem.id !== item.id)
      );
    }
  };

  const checkedCount = items.filter(
    (item) => item.is_checked
  ).length;

  const progress =
    items.length > 0
      ? Math.round((checkedCount / items.length) * 100)
      : 0;

  return (
    <div className="border-t border-[#F0E9EC] p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h4 className="font-semibold text-[#704C61]">
            🎀 持ち物チェックリスト
          </h4>
          <p className="mt-1 text-xs text-[#A898A1]">
            忘れ物がないか確認しよう ♡
          </p>
        </div>

        <span className="shrink-0 text-xs font-semibold text-[#B47D9F]">
          {checkedCount} / {items.length}
        </span>
      </div>

      {/* 進捗バー */}
      <div className="mb-5 h-2 overflow-hidden rounded-full bg-[#F3EAF0]">
        <div
          className="h-full rounded-full bg-[#C38BAF] transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      {loading ? (
        <p className="py-5 text-center text-sm text-[#AD8CA0]">
          持ち物リストを準備しています...
        </p>
      ) : (
        <div className="space-y-5">
          {categories.map((category) => {
            const categoryItems = items.filter(
              (item) => item.category === category.id
            );

            if (categoryItems.length === 0) return null;

            return (
              <div key={category.id}>
                <h5 className="mb-2 text-sm font-semibold text-[#94788A]">
                  {category.emoji} {category.label}
                </h5>

                <div className="space-y-1">
                  {categoryItems.map((item) => (
                    <div
                      key={item.id}
                      className="group flex items-center gap-2 rounded-xl px-2 py-2 transition hover:bg-[#FBF7F9]"
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggle(item)}
                        disabled={savingId !== null}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            item.is_checked
                              ? "border-[#C38BAF] bg-[#C38BAF] text-white"
                              : "border-[#DCCBD5] bg-white"
                          }`}
                        >
                          {item.is_checked && <Check size={13} />}
                        </span>

                        <span
                          className={`text-sm transition ${
                            item.is_checked
                              ? "text-[#B8A9B1] line-through"
                              : "text-[#75636F]"
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        aria-label={`${item.label}を削除`}
                        className="rounded-lg p-2 text-[#C7B6C0] transition hover:bg-[#F8EAF0] hover:text-[#BD7898]"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* 項目追加 */}
          <div className="rounded-xl bg-[#FBF7F9] p-4">
            <p className="mb-3 text-sm font-semibold text-[#94788A]">
              自分の持ち物を追加
            </p>

            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="mb-2 w-full rounded-xl border border-[#EEE3E9] bg-white px-3 py-2.5 text-sm text-[#75636F] outline-none focus:border-[#C38BAF]"
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.emoji} {category.label}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAdd();
                  }
                }}
                placeholder="例：お気に入りのヘアアクセ"
                maxLength={100}
                className="min-w-0 flex-1 rounded-xl border border-[#EEE3E9] bg-white px-3 py-2.5 text-sm text-[#75636F] outline-none placeholder:text-[#C5B5BE] focus:border-[#C38BAF]"
              />

              <button
                type="button"
                onClick={() => void handleAdd()}
                disabled={!newLabel.trim() || adding}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-[#C38BAF] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#B47D9F] disabled:opacity-40"
              >
                <Plus size={16} />
                追加
              </button>
            </div>
          </div>

          {progress === 100 && items.length > 0 && (
            <div className="rounded-xl bg-[#F8EDF3] p-4 text-center text-sm font-medium text-[#A66B86]">
              全部チェック完了！準備ばっちりだね ♡
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-xl bg-[#FFF1F3] p-3 text-xs text-[#BD7898]">
          {error}
        </p>
      )}
    </div>
  );
}

export default function LivePreparation() {
  const [setlists, setSetlists] = useState<LiveSetlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadLiveSetlists = async () => {
      setLoading(true);
      setError("");

      const supabase = createClient();

      const { data, error } = await supabase
        .from("setlists")
        .select("id, name, event_date, venue, notes, created_at")
        .eq("setlist_type", "live")
        .order("event_date", {
          ascending: true,
          nullsFirst: false,
        });

      if (!mounted) return;

      if (error) {
        console.error("ライブ情報の取得に失敗しました:", error);
        setError("ライブ情報を読み込めませんでした。");
      } else {
        setSetlists(data ?? []);
      }

      setLoading(false);
    };

    void loadLiveSetlists();

    return () => {
      mounted = false;
    };
  }, []);

  const upcomingLives = setlists.filter(
    (live) =>
      !live.event_date || getDaysUntil(live.event_date) >= 0
  );

  const pastLives = setlists.filter(
    (live) =>
      live.event_date && getDaysUntil(live.event_date) < 0
  );

  return (
    <div className="space-y-8">
      {/* タイトル */}
      <div>
        <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
          LIVE PREPARATION
        </p>
        <h2 className="mt-2 text-2xl font-semibold">
          ライブ準備
        </h2>
        <p className="mt-2 text-sm text-[#A898A1]">
          本番に向けて、少しずつ準備していこう。♡
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-[#AD8CA0]">
          ライブ情報を読み込んでいます...
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#C27E9B]">
          {error}
        </div>
      ) : (
        <>
          {/* これからのライブ */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Sparkles size={18} className="text-[#C38BAF]" />
              <h3 className="font-semibold">これからのライブ</h3>
            </div>

            {upcomingLives.length === 0 ? (
              <div className="rounded-2xl border border-[#F0E9EC] bg-white p-8 text-center">
                <CalendarDays
                  size={30}
                  className="mx-auto mb-3 text-[#C38BAF]"
                />
                <p className="font-medium">
                  予定されているライブはありません
                </p>
                <p className="mt-2 text-xs text-[#AE9DA7]">
                  セットリストでライブを登録すると、ここに表示されるよ。
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {upcomingLives.map((live) => {
                  const days = live.event_date
                    ? getDaysUntil(live.event_date)
                    : null;

                  return (
                    <div
                      key={live.id}
                      className="overflow-hidden rounded-2xl border border-[#F0E9EC] bg-white"
                    >
                      {/* カウントダウン */}
                      <div className="bg-[#F8EDF3] p-5">
                        <p className="text-xs font-semibold tracking-widest text-[#AE7895]">
                          {days === null
                            ? "LIVE DATE"
                            : days === 0
                              ? "TODAY IS THE DAY!"
                              : "COUNTDOWN"}
                        </p>

                        <div className="mt-2 flex items-end justify-between gap-3">
                          <div>
                            <h3 className="text-xl font-semibold text-[#704C61]">
                              {live.name}
                            </h3>

                            {live.event_date && (
                              <p className="mt-2 text-xs text-[#A98498]">
                                {formatDate(live.event_date)}
                              </p>
                            )}
                          </div>

                          {days !== null && (
                            <div className="shrink-0 text-right">
                              {days === 0 ? (
                                <p className="text-xl font-bold text-[#B66F91]">
                                  本番当日！
                                </p>
                              ) : (
                                <>
                                  <p className="text-4xl font-bold leading-none text-[#B66F91]">
                                    {days}
                                  </p>
                                  <p className="mt-1 text-xs text-[#A98498]">
                                    DAYS LEFT
                                  </p>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* ライブ情報 */}
                      <div className="space-y-3 p-5">
                        {live.venue && (
                          <div className="flex items-center gap-2 text-sm text-[#897783]">
                            <MapPin
                              size={16}
                              className="shrink-0 text-[#C38BAF]"
                            />
                            {live.venue}
                          </div>
                        )}

                        {live.event_date && (
                          <div className="flex items-center gap-2 text-sm text-[#897783]">
                            <Clock3
                              size={16}
                              className="shrink-0 text-[#C38BAF]"
                            />
                            {formatDate(live.event_date)}
                          </div>
                        )}

                        {live.notes && (
                          <div className="rounded-xl bg-[#FBF7F9] p-4">
                            <p className="mb-1 text-xs font-semibold text-[#B47D9F]">
                              ライブメモ
                            </p>
                            <p className="whitespace-pre-wrap text-sm leading-6 text-[#897783]">
                              {live.notes}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* 持ち物チェックリスト */}
                      <LiveChecklist liveId={live.id} />
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 過去のライブ */}
          {pastLives.length > 0 && (
            <section>
              <div className="mb-4 flex items-center gap-2">
                <Music2 size={18} className="text-[#9384C5]" />
                <h3 className="font-semibold">これまでのライブ</h3>
              </div>

              <div className="space-y-3">
                {pastLives.map((live) => (
                  <div
                    key={live.id}
                    className="rounded-2xl border border-[#F0E9EC] bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold">
                          {live.name}
                        </h4>
                        {live.event_date && (
                          <p className="mt-1 text-xs text-[#AE9DA7]">
                            {formatDate(live.event_date)}
                          </p>
                        )}
                        {live.venue && (
                          <p className="mt-2 flex items-center gap-1 text-xs text-[#A898A1]">
                            <MapPin size={13} />
                            {live.venue}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full bg-[#F3EFF8] px-3 py-1 text-xs text-[#9384C5]">
                        終了
                      </span>
                    </div>

                    {live.notes && (
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#A898A1]">
                        {live.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <div className="flex items-center justify-center gap-2 pb-4 text-xs text-[#C0AAB7]">
        <Heart size={13} />
        最高のライブになりますように ♡
      </div>
    </div>
  );
}
