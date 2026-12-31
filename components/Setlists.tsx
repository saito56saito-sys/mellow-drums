
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  Trash2,
  CalendarDays,
  Music2,
  X,
  Save,
  MapPin,
  Mic2,
  Drum,
  Archive,
  ChevronDown,
  GripVertical,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Setlist = {
  id: string;
  name: string;
  event_date: string | null;
  venue: string | null;
  notes: string | null;
  setlist_type: "live" | "practice";
  created_at: string;
};

type Song = {
  id: string;
  title: string;
  artist: string | null;
  duration_seconds: number | null;
};

type SetlistSong = {
  id: string;
  setlist_id: string;
  song_id: string | null;
  title_snapshot: string;
  artist_snapshot: string | null;
  position: number;
  notes: string | null;
  duration_seconds: number | null;
};

type SortableSongProps = {
  song: SetlistSong;
  onRemove: (id: string) => void;
};

function SortableSong({ song, onRemove }: SortableSongProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: song.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-2xl border border-[#F0E9EC] bg-white p-3 sm:p-4"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`${song.title_snapshot}の曲順を変更`}
        className="shrink-0 cursor-grab touch-none rounded-xl p-2 text-[#B9AAB2] active:cursor-grabbing active:bg-[#F8F0F4]"
      >
        <GripVertical size={21} />
      </button>

      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EAF5] text-sm font-semibold text-[#9C86B5]">
        {String(song.position + 1).padStart(2, "0")}
      </div>

      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-semibold text-[#51434D]">
          {song.title_snapshot}
        </p>
        <p className="mt-1 text-xs text-[#A18F99]">
          {song.artist_snapshot || "アーティスト未登録"}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onRemove(song.id)}
        aria-label={`${song.title_snapshot}をセットリストから削除`}
        className="shrink-0 rounded-full p-2 text-[#C58E9B] transition hover:bg-[#FFF1F3]"
      >
        <Trash2 size={17} />
      </button>
    </div>
  );
}

export default function Setlists() {
  const [supabase] = useState(() => createClient());

  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showPastModal, setShowPastModal] = useState(false);

  const [name, setName] = useState("");
  const [setlistType, setSetlistType] =
    useState<"live" | "practice">("practice");
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [notes, setNotes] = useState("");

  // セットリスト詳細
  const [selectedSetlist, setSelectedSetlist] =
    useState<Setlist | null>(null);
  const [setlistSongs, setSetlistSongs] = useState<SetlistSong[]>([]);
  const [availableSongs, setAvailableSongs] = useState<Song[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [songSaving, setSongSaving] = useState(false);
  const [songSearch, setSongSearch] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}`;

  // セットリストを取得
  const loadSetlists = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("setlists")
      .select("*")
      .order("event_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("セットリスト取得エラー:", error);
      alert("セットリストを読み込めませんでした。");
    } else {
      setSetlists((data ?? []) as Setlist[]);
    }

    setLoading(false);
  };

  useEffect(() => {
    void loadSetlists();
  }, []);

  // セットリストの曲を取得
  const loadSetlistSongs = async (setlistId: string) => {
    const { data, error } = await supabase
      .from("setlist_songs")
      .select(
        "id, setlist_id, song_id, title_snapshot, artist_snapshot, position, notes, duration_seconds"
      )
      .eq("setlist_id", setlistId)
      .order("position", { ascending: true });

    if (error) {
      console.error("セットリスト曲取得エラー:", error);
      alert("セットリストの曲を読み込めませんでした。");
      return null;
    }

    return (data ?? []) as SetlistSong[];
  };

  // マイソングを取得
  const loadAvailableSongs = async () => {
    const { data, error } = await supabase
      .from("songs")
      .select("id, title, artist, duration_seconds")
      .is("deleted_at", null)
      .order("title", { ascending: true });

    if (error) {
      console.error("マイソング取得エラー:", error);
      alert("登録曲を読み込めませんでした。");
      return null;
    }

    return (data ?? []) as Song[];
  };

  // セットリスト詳細を開く
  const openSetlist = async (setlist: Setlist) => {
    setSelectedSetlist(setlist);
    setShowPastModal(false);
    setSongSearch("");
    setDetailLoading(true);

    const [songs, library] = await Promise.all([
      loadSetlistSongs(setlist.id),
      loadAvailableSongs(),
    ]);

    if (songs !== null) setSetlistSongs(songs);
    if (library !== null) setAvailableSongs(library);

    setDetailLoading(false);
  };

  // 通常画面と過去のセットリストに分類
  const { activeSetlists, pastSetlists } = useMemo(() => {
    const active: Setlist[] = [];
    const past: Setlist[] = [];

    setlists.forEach((setlist) => {
      if (setlist.event_date && setlist.event_date.slice(0, 7) < currentMonth) {
        past.push(setlist);
      } else {
        active.push(setlist);
      }
    });

    return {
      activeSetlists: active,
      pastSetlists: past,
    };
  }, [setlists, currentMonth]);

  // 過去のセットリストを年月ごとにまとめる
  const pastGroups = useMemo(() => {
    const groups: Record<string, Setlist[]> = {};

    pastSetlists.forEach((setlist) => {
      if (!setlist.event_date) return;

      const monthKey = setlist.event_date.slice(0, 7);

      if (!groups[monthKey]) groups[monthKey] = [];
      groups[monthKey].push(setlist);
    });

    return Object.entries(groups)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([month, items]) => ({
        month,
        label: `${Number(month.slice(0, 4))}年${Number(
          month.slice(5, 7)
        )}月`,
        items: [...items].sort((a, b) =>
          (b.event_date ?? "").localeCompare(a.event_date ?? "")
        ),
      }));
  }, [pastSetlists]);

  // フォームを初期化
  const resetForm = () => {
    setName("");
    setSetlistType("practice");
    setEventDate("");
    setVenue("");
    setNotes("");
    setShowForm(false);
  };

  // セットリストを保存
  const handleSave = async () => {
    if (!name.trim()) {
      alert("セットリスト名を入力してね。");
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

    const { error } = await supabase.from("setlists").insert({
      user_id: user.id,
      name: name.trim(),
      setlist_type: setlistType,
      event_date: eventDate || null,
      venue: venue.trim() || null,
      notes: notes.trim() || null,
    });

    if (error) {
      console.error("セットリスト保存エラー:", error);
      alert("セットリストを保存できませんでした。");
      setSaving(false);
      return;
    }

    resetForm();
    setSaving(false);
    await loadSetlists();
  };

  // セットリストを削除
  const handleDelete = async (id: string) => {
    if (!window.confirm("このセットリストを削除しますか？")) return;

    const { error } = await supabase
      .from("setlists")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("セットリスト削除エラー:", error);
      alert("削除できませんでした。");
      return;
    }

    if (selectedSetlist?.id === id) setSelectedSetlist(null);
    await loadSetlists();
  };

  // 曲をセットリストに追加
  const handleAddSong = async (song: Song) => {
    if (!selectedSetlist || songSaving) return;

    const alreadyAdded = setlistSongs.some(
      (item) => item.song_id === song.id
    );

    if (alreadyAdded) {
      alert("この曲はすでに追加されています。");
      return;
    }

    setSongSaving(true);

    const nextPosition = setlistSongs.length;

    const { error } = await supabase.from("setlist_songs").insert({
      setlist_id: selectedSetlist.id,
      song_id: song.id,
      title_snapshot: song.title,
      artist_snapshot: song.artist,
      duration_seconds: song.duration_seconds,
      position: nextPosition,
    });

    if (error) {
      console.error("曲の追加エラー:", error);
      alert(`曲を追加できませんでした: ${error.message}`);
      setSongSaving(false);
      return;
    }

    const updated = await loadSetlistSongs(selectedSetlist.id);
    if (updated !== null) setSetlistSongs(updated);

    setSongSaving(false);
  };

  // セットリストから曲を削除
  const handleRemoveSong = async (id: string) => {
    if (!selectedSetlist || songSaving) return;

    const target = setlistSongs.find((song) => song.id === id);
    if (!target) return;

    if (!window.confirm(`「${target.title_snapshot}」をセットリストから外しますか？`)) {
      return;
    }

    setSongSaving(true);

    const { error } = await supabase
      .from("setlist_songs")
      .delete()
      .eq("id", id)
      .eq("setlist_id", selectedSetlist.id);

    if (error) {
      console.error("曲の削除エラー:", error);
      alert("曲を削除できませんでした。");
      setSongSaving(false);
      return;
    }

    const updated = await loadSetlistSongs(selectedSetlist.id);

    if (updated !== null) {
      const normalized = updated.map((song, index) => ({
        ...song,
        position: index,
      }));

      setSetlistSongs(normalized);

      for (const song of normalized) {
        const { error: updateError } = await supabase
          .from("setlist_songs")
          .update({ position: song.position })
          .eq("id", song.id)
          .eq("setlist_id", selectedSetlist.id);

        if (updateError) {
          console.error("曲順更新エラー:", updateError);
          alert("曲順の整理に失敗しました。");
          break;
        }
      }
    }

    setSongSaving(false);
  };

  // ドラッグ＆ドロップで曲順を変更
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id || !selectedSetlist || songSaving) {
      return;
    }

    const oldIndex = setlistSongs.findIndex(
      (song) => song.id === active.id
    );
    const newIndex = setlistSongs.findIndex(
      (song) => song.id === over.id
    );

    if (oldIndex < 0 || newIndex < 0) return;

    const reordered = arrayMove(setlistSongs, oldIndex, newIndex).map(
      (song, index) => ({
        ...song,
        position: index,
      })
    );

    setSetlistSongs(reordered);
    setSongSaving(true);

    let failed = false;

    for (const song of reordered) {
      const { error } = await supabase
        .from("setlist_songs")
        .update({ position: song.position })
        .eq("id", song.id)
        .eq("setlist_id", selectedSetlist.id);

      if (error) {
        console.error("曲順保存エラー:", error);
        failed = true;
        break;
      }
    }

    if (failed) {
      alert("曲順を保存できませんでした。元の順番を再読み込みします。");
      const refreshed = await loadSetlistSongs(selectedSetlist.id);
      if (refreshed !== null) setSetlistSongs(refreshed);
    }

    setSongSaving(false);
  };

  const formatDate = (date: string) => {
    const [year, month, day] = date.split("-");
    return `${year}年${Number(month)}月${Number(day)}日`;
  };

  const filteredAvailableSongs = availableSongs.filter((song) => {
    const keyword = songSearch.toLowerCase();

    return (
      song.title.toLowerCase().includes(keyword) ||
      (song.artist ?? "").toLowerCase().includes(keyword)
    );
  });

  // セットリストカード
  const renderSetlistCard = (setlist: Setlist) => (
    <div
      key={setlist.id}
      onClick={() => void openSetlist(setlist)}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          void openSetlist(setlist);
        }
      }}
      className="cursor-pointer rounded-2xl border border-[#F0E9EC] bg-white p-5 transition hover:border-[#E4C9D9] hover:bg-[#FFFCFD]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
              setlist.setlist_type === "live"
                ? "bg-[#FBF0F6] text-[#B47D9F]"
                : "bg-[#F5F1FA] text-[#8878B8]"
            }`}
          >
            {setlist.setlist_type === "live" ? "LIVE" : "PRACTICE"}
          </span>

          <h4 className="mt-3 text-base font-semibold text-[#51434D]">
            {setlist.name}
          </h4>

          {setlist.event_date && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-[#AE9DA7]">
              <CalendarDays size={14} />
              {formatDate(setlist.event_date)}
            </p>
          )}

          {setlist.venue && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#AE9DA7]">
              <MapPin size={14} />
              {setlist.venue}
            </p>
          )}

          {setlist.notes && (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#796873]">
              {setlist.notes}
            </p>
          )}

          <p className="mt-4 text-xs font-medium text-[#B47D9F]">
            曲を追加・編集する →
          </p>
        </div>

        <button
          onClick={(event) => {
            event.stopPropagation();
            void handleDelete(setlist.id);
          }}
          className="shrink-0 rounded-full p-2 text-[#C5AAB8] transition hover:bg-[#FBEFF3] hover:text-[#C27E9B]"
          aria-label="セットリストを削除"
        >
          <Trash2 size={17} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-7">
      {/* タイトル */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
            MY SETLIST
          </p>
          <h2 className="mt-2 text-2xl font-semibold">セットリスト</h2>
          <p className="mt-2 text-sm text-[#AE9DA7]">
            今日の練習も、大切なライブも。♡
          </p>
        </div>

        <button
          onClick={() => setShowForm(true)}
          className="flex shrink-0 items-center gap-2 rounded-full bg-[#C38BAF] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B47D9F]"
        >
          <Plus size={17} />
          作成する
        </button>
      </div>

      {/* 件数 */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#F0E9EC] bg-white p-5">
          <Mic2 size={19} className="mb-3 text-[#C38BAF]" />
          <p className="text-2xl font-semibold">
            {setlists.filter((s) => s.setlist_type === "live").length}
          </p>
          <p className="mt-1 text-xs text-[#AE9DA7]">ライブ用</p>
        </div>

        <div className="rounded-2xl border border-[#F0E9EC] bg-white p-5">
          <Drum size={19} className="mb-3 text-[#9384C5]" />
          <p className="text-2xl font-semibold">
            {setlists.filter((s) => s.setlist_type === "practice").length}
          </p>
          <p className="mt-1 text-xs text-[#AE9DA7]">練習用</p>
        </div>
      </div>

      {/* 新規作成フォーム */}
      {showForm && (
        <div className="rounded-3xl border border-[#EEDFE8] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="font-semibold">新しいセットリスト</h3>
            <button
              onClick={resetForm}
              className="rounded-full p-2 text-[#AE9DA7] hover:bg-[#FAF5F7]"
              aria-label="閉じる"
            >
              <X size={19} />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium">使用目的</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSetlistType("practice")}
                  className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                    setlistType === "practice"
                      ? "border-[#9384C5] bg-[#F7F5FC] text-[#8272B8]"
                      : "border-[#EEE7EA] bg-[#FBF9F8] text-[#9B8B94]"
                  }`}
                >
                  <Drum size={16} className="mr-1 inline" />
                  スタジオ練習
                </button>

                <button
                  type="button"
                  onClick={() => setSetlistType("live")}
                  className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                    setlistType === "live"
                      ? "border-[#C38BAF] bg-[#FBF3F8] text-[#A86F91]"
                      : "border-[#EEE7EA] bg-[#FBF9F8] text-[#9B8B94]"
                  }`}
                >
                  <Mic2 size={16} className="mr-1 inline" />
                  ライブ
                </button>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                セットリスト名
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  setlistType === "live"
                    ? "例：文化祭ライブ"
                    : "例：今日のスタジオ練習"
                }
                className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                日付（任意）
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                会場・スタジオ（任意）
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="例：学校の音楽室"
                className="w-full rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                メモ（任意）
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="セットリストについてのメモ"
                className="w-full resize-none rounded-xl border border-[#EEE7EA] bg-[#FBF9F8] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
              />
            </div>

            <button
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C38BAF] py-3.5 text-sm font-semibold text-white transition hover:bg-[#B47D9F] disabled:opacity-50"
            >
              <Save size={17} />
              {saving ? "保存中..." : "セットリストを保存する"}
            </button>
          </div>
        </div>
      )}

      {/* 通常画面 */}
      <section className="space-y-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
            YOUR COLLECTION
          </p>
          <h3 className="mt-1 text-lg font-semibold">
            今月・これからの予定
          </h3>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#AE9DA7]">
            読み込み中...
          </div>
        ) : activeSetlists.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E8DDE3] bg-white p-9 text-center">
            <Music2 size={30} className="mx-auto mb-3 text-[#C38BAF]" />
            <p className="text-sm font-medium">
              予定されているセットリストはありません
            </p>
            <p className="mt-1 text-xs text-[#AE9DA7]">
              新しいセットリストを作ってみよう！♡
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeSetlists.map(renderSetlistCard)}
          </div>
        )}
      </section>

      {/* 過去のセットリスト */}
      {!loading && pastSetlists.length > 0 && (
        <button
          onClick={() => setShowPastModal(true)}
          className="flex w-full items-center justify-between rounded-2xl border border-[#EEDFE8] bg-white p-5 text-left transition hover:bg-[#FCF7FA]"
        >
          <span className="flex items-center gap-3">
            <span className="rounded-xl bg-[#F6EAF1] p-3 text-[#B47D9F]">
              <Archive size={20} />
            </span>
            <span>
              <span className="block text-sm font-semibold">
                過去のセットリスト
              </span>
              <span className="mt-1 block text-xs text-[#AE9DA7]">
                {pastSetlists.length}件の記録を見る
              </span>
            </span>
          </span>
          <ChevronDown size={19} className="text-[#B9AAB2]" />
        </button>
      )}

      {/* 過去のセットリストモーダル */}
      {showPastModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#51434D]/40 p-4 backdrop-blur-sm"
          onClick={() => setShowPastModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-[#FBF9F8] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EEE7EA] bg-white px-5 py-4 sm:px-7">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#B9AAB2]">
                  YOUR MEMORIES
                </p>
                <h3 className="mt-1 text-lg font-semibold">
                  過去のセットリスト
                </h3>
              </div>
              <button
                onClick={() => setShowPastModal(false)}
                className="rounded-full p-2 text-[#AE9DA7] transition hover:bg-[#FAF5F7]"
                aria-label="閉じる"
              >
                <X size={21} />
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-7">
              {pastGroups.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#AE9DA7]">
                  過去のセットリストはありません。
                </p>
              ) : (
                <div className="space-y-7">
                  {pastGroups.map((group) => (
                    <section key={group.month} className="space-y-3">
                      <h4 className="flex items-center gap-2 font-semibold text-[#A87996]">
                        <CalendarDays size={17} />
                        {group.label}
                      </h4>
                      <div className="space-y-3">
                        {group.items.map(renderSetlistCard)}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* セットリスト詳細・曲編集 */}
      {selectedSetlist && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#51434D]/45 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setSelectedSetlist(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-[#FBF9F8] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#EEE7EA] bg-white px-5 py-5 sm:px-7">
              <div className="min-w-0">
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                  selectedSetlist.setlist_type === "live"
                    ? "bg-[#FBF0F6] text-[#B47D9F]"
                    : "bg-[#F5F1FA] text-[#8878B8]"
                }`}>
                  {selectedSetlist.setlist_type === "live" ? "LIVE" : "PRACTICE"}
                </span>
                <h3 className="mt-2 break-words text-xl font-semibold text-[#51434D]">
                  {selectedSetlist.name}
                </h3>
                <p className="mt-1 text-xs text-[#AE9DA7]">
                  曲を追加して、好きな順番に並べ替えよう。
                </p>
              </div>

              <button
                onClick={() => setSelectedSetlist(null)}
                className="ml-3 shrink-0 rounded-full p-2 text-[#AE9DA7] hover:bg-[#FAF5F7]"
                aria-label="閉じる"
              >
                <X size={21} />
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-7">
              {detailLoading ? (
                <div className="py-12 text-center text-sm text-[#AE9DA7]">
                  曲を読み込んでいます...
                </div>
              ) : (
                <div className="space-y-7">
                  {/* 登録済みの曲 */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-[#51434D]">
                        セットリストの曲
                      </h4>
                      <span className="text-xs text-[#AE9DA7]">
                        {setlistSongs.length}曲
                      </span>
                    </div>

                    {setlistSongs.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#E8DDE3] bg-white p-8 text-center">
                        <Music2 size={27} className="mx-auto mb-3 text-[#C38BAF]" />
                        <p className="text-sm font-medium text-[#75636E]">
                          まだ曲がありません
                        </p>
                        <p className="mt-1 text-xs text-[#AE9DA7]">
                          下から曲を追加してみよう ♡
                        </p>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-[#AE9DA7]">
                          左の持ち手をドラッグすると曲順を変更できるよ。
                        </p>

                        <DndContext
                          sensors={sensors}
                          collisionDetection={closestCenter}
                          onDragEnd={handleDragEnd}
                        >
                          <SortableContext
                            items={setlistSongs.map((song) => song.id)}
                            strategy={verticalListSortingStrategy}
                          >
                            <div className="space-y-2">
                              {setlistSongs.map((song) => (
                                <SortableSong
                                  key={song.id}
                                  song={song}
                                  onRemove={(id) => void handleRemoveSong(id)}
                                />
                              ))}
                            </div>
                          </SortableContext>
                        </DndContext>
                      </>
                    )}

                    {songSaving && (
                      <p className="text-center text-xs text-[#B47D9F]">
                        保存しています...
                      </p>
                    )}
                  </section>

                  {/* 曲を追加 */}
                  <section className="space-y-3">
                    <div>
                      <h4 className="font-semibold text-[#51434D]">
                        <Plus size={17} className="mr-1 inline text-[#B47D9F]" />
                        マイソングから曲を追加
                      </h4>
                      <p className="mt-1 text-xs text-[#AE9DA7]">
                        登録済みの曲を選んで追加できるよ。
                      </p>
                    </div>

                    <input
                      type="text"
                      value={songSearch}
                      onChange={(e) => setSongSearch(e.target.value)}
                      placeholder="曲名・アーティスト名で検索"
                      className="w-full rounded-xl border border-[#EEE7EA] bg-white px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
                    />

                    {filteredAvailableSongs.length === 0 ? (
                      <div className="rounded-2xl bg-white p-6 text-center text-sm text-[#AE9DA7]">
                        {availableSongs.length === 0
                          ? "マイソングに登録されている曲がありません。"
                          : "該当する曲が見つかりませんでした。"}
                      </div>
                    ) : (
                      <div className="max-h-64 space-y-2 overflow-y-auto">
                        {filteredAvailableSongs.map((song) => {
                          const alreadyAdded = setlistSongs.some(
                            (item) => item.song_id === song.id
                          );

                          return (
                            <div
                              key={song.id}
                              className="flex items-center gap-3 rounded-2xl border border-[#F0E9EC] bg-white p-3"
                            >
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EAF5] text-[#9C86B5]">
                                <Music2 size={19} />
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="break-words text-sm font-semibold text-[#51434D]">
                                  {song.title}
                                </p>
                                <p className="mt-1 text-xs text-[#A18F99]">
                                  {song.artist || "アーティスト未登録"}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={alreadyAdded || songSaving}
                                onClick={() => void handleAddSong(song)}
                                className="flex shrink-0 items-center gap-1 rounded-full bg-[#F8F0F4] px-3 py-2 text-xs font-semibold text-[#B47D9F] transition hover:bg-[#F2E4EC] disabled:bg-[#F5F3F4] disabled:text-[#BDB3B8]"
                              >
                                {alreadyAdded ? "追加済み" : (
                                  <>
                                    <Plus size={14} />
                                    追加
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
