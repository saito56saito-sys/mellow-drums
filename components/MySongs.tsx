
"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Plus,
  Music2,
  Pencil,
  Trash2,
  X,
  Save,
  Search,
  RotateCcw,
  Archive,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Song = {
  id: string;
  title: string;
  artist: string | null;
  bpm: number | null;
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
};

const emptyForm = {
  title: "",
  artist: "",
  bpm: "",
  notes: "",
};

export default function MySongs() {
  const [supabase] = useState(() => createClient());
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  // 曲の読み込み
  async function loadSongs() {
    setLoading(true);
    setMessage("");

    let query = supabase
      .from("songs")
      .select(
        "id, title, artist, bpm, notes, created_at, deleted_at"
      )
      .order("created_at", { ascending: false });

    if (showHistory) {
      query = query.not("deleted_at", "is", null);
    } else {
      query = query.is("deleted_at", null);
    }

    const { data, error } = await query;

    if (error) {
      console.error("曲の読み込みエラー:", error);
      setMessage(`曲の読み込みに失敗しました: ${error.message}`);
    } else {
      setSongs((data ?? []) as Song[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    void loadSongs();
  }, [showHistory]);

  function openNewForm() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setMessage("");
  }

  function openEditForm(song: Song) {
    setEditingId(song.id);
    setForm({
      title: song.title,
      artist: song.artist ?? "",
      bpm: song.bpm?.toString() ?? "",
      notes: song.notes ?? "",
    });
    setShowForm(true);
    setMessage("");
  }

  // 曲の追加・編集
  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.title.trim()) {
      setMessage("曲名を入力してください。");
      return;
    }

    const bpmValue = form.bpm.trim() ? Number(form.bpm) : null;

    if (
      bpmValue !== null &&
      (!Number.isInteger(bpmValue) || bpmValue < 1 || bpmValue > 400)
    ) {
      setMessage("BPMは1〜400の整数で入力してください。");
      return;
    }

    setSaving(true);
    setMessage("");

    const songData = {
      title: form.title.trim(),
      artist: form.artist.trim() || null,
      bpm: bpmValue,
      notes: form.notes.trim() || null,
    };

    let result;

    if (editingId) {
      result = await supabase
        .from("songs")
        .update(songData)
        .eq("id", editingId);
    } else {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        setMessage("ログイン情報を取得できませんでした。");
        setSaving(false);
        return;
      }

      result = await supabase.from("songs").insert({
        ...songData,
        user_id: user.id,
      });
    }

    if (result.error) {
      console.error("保存エラー:", result.error);
      setMessage(`保存できませんでした: ${result.error.message}`);
      setSaving(false);
      return;
    }

    setSaving(false);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    await loadSongs();
  }

  // 論理削除
  async function handleDelete(id: string) {
    if (!window.confirm("マイソングからは削除されますが、この曲を過去の曲履歴に移動しますか？")) {
      return;
    }

    const { error } = await supabase
      .from("songs")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      console.error("削除エラー:", error);
      setMessage(`移動できませんでした: ${error.message}`);
      return;
    }

    setMessage("曲を過去の曲履歴に移動しました。");
    await loadSongs();
  }

  // 曲の復活
  async function handleRestore(id: string) {
    if (!window.confirm("この曲をマイソングに復活させますか？")) {
      return;
    }

    const { error } = await supabase
      .from("songs")
      .update({ deleted_at: null })
      .eq("id", id);

    if (error) {
      console.error("復活エラー:", error);
      setMessage(`復活できませんでした: ${error.message}`);
      return;
    }

    setMessage("曲をマイソングに復活させました！");
    await loadSongs();
  }

  const filteredSongs = songs.filter((song) => {
    const keyword = search.toLowerCase();

    return (
      song.title.toLowerCase().includes(keyword) ||
      (song.artist ?? "").toLowerCase().includes(keyword)
    );
  });

  return (
    <div className="space-y-7">
      {/* ページ紹介 */}
      <div className="rounded-[28px] bg-[#F2EAF5] p-7 sm:p-9">
        <p className="text-[10px] font-semibold tracking-[0.2em] text-[#A18BB0]">
          MY MUSIC LIBRARY
        </p>
        <h2 className="mt-3 text-2xl font-semibold text-[#51434D]">
          {showHistory ? "過去の曲履歴" : "マイソング"}
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#98869F]">
          {showHistory
            ? "以前登録していた曲を振り返ろう。いつでも復活できるよ。"
            : "練習したい曲をまとめて管理しよう。お気に入りの曲をここに集めてね。"}
        </p>
      </div>

      {/* 表示切り替え */}
      <div className="flex gap-2 rounded-2xl bg-[#F8F3F6] p-1.5">
        <button
          onClick={() => {
            setShowHistory(false);
            setSearch("");
            setMessage("");
          }}
          className={`flex-1 rounded-xl py-3 text-sm font-semibold transition ${
            !showHistory
              ? "bg-white text-[#B47D9F] shadow-sm"
              : "text-[#A18F99]"
          }`}
        >
          <Music2 size={16} className="mr-2 inline" />
          マイソング
        </button>

        <button
          onClick={() => {
            setShowHistory(true);
            setSearch("");
            setMessage("");
          }}
          className={`flex-1 rounded-xl py-3 text-sm font-semibold transition ${
            showHistory
              ? "bg-white text-[#B47D9F] shadow-sm"
              : "text-[#A18F99]"
          }`}
        >
          <Archive size={16} className="mr-2 inline" />
          過去の曲履歴
        </button>
      </div>

      {/* 曲数と追加ボタン */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#AE9DA7]">
            {showHistory ? "PAST SONGS" : "MY SONGS"}
          </p>
          <p className="mt-1 text-xl font-semibold text-[#51434D]">
            {showHistory ? "履歴" : "登録曲"}{" "}
            <span className="text-[#B47D9F]">{songs.length}</span> 曲
          </p>
        </div>

        {!showHistory && (
          <button
            onClick={openNewForm}
            className="flex items-center gap-2 rounded-full bg-[#C38BAF] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B47D9F]"
          >
            <Plus size={17} />
            曲を追加
          </button>
        )}
      </div>

      {/* 検索 */}
      <div className="flex items-center gap-3 rounded-2xl border border-[#F0E9EC] bg-white px-4 py-3">
        <Search size={18} className="text-[#B8A5B0]" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="曲名・アーティスト名で検索"
          className="w-full bg-transparent text-sm text-[#51434D] outline-none placeholder:text-[#C4B7BE]"
        />
      </div>

      {/* メッセージ */}
      {message && (
        <p className="rounded-xl bg-[#FFF1F1] px-4 py-3 text-sm text-[#B47D9F]">
          {message}
        </p>
      )}

      {/* 追加・編集フォーム */}
      {showForm && !showHistory && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-[#F0E3EB] bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-[#51434D]">
              {editingId ? "曲を編集" : "新しい曲を追加"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="フォームを閉じる"
              className="rounded-full p-2 text-[#B8A5B0] hover:bg-[#FAF5F7]"
            >
              <X size={19} />
            </button>
          </div>

          <div>
            <label className="mb-2 block text-sm text-[#8F7D88]">
              曲名 <span className="text-[#C38BAF]">必須</span>
            </label>
            <input
              required
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              placeholder="例：天体観測"
              className="w-full rounded-xl border border-[#EEE5EA] bg-[#FFFCFD] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-[#8F7D88]">
              アーティスト名
            </label>
            <input
              value={form.artist}
              onChange={(event) =>
                setForm({ ...form, artist: event.target.value })
              }
              placeholder="例：BUMP OF CHICKEN"
              className="w-full rounded-xl border border-[#EEE5EA] bg-[#FFFCFD] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-[#8F7D88]">
              BPM
            </label>
            <input
              type="number"
              min="1"
              max="400"
              step="1"
              value={form.bpm}
              onChange={(event) =>
                setForm({ ...form, bpm: event.target.value })
              }
              placeholder="例：120"
              className="w-full rounded-xl border border-[#EEE5EA] bg-[#FFFCFD] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-[#8F7D88]">
              練習メモ
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
              }
              placeholder="苦手なフレーズや練習ポイントなど..."
              className="w-full resize-y rounded-xl border border-[#EEE5EA] bg-[#FFFCFD] px-4 py-3 text-sm outline-none focus:border-[#C38BAF]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C38BAF] py-3 font-semibold text-white transition hover:bg-[#B47D9F] disabled:opacity-50"
          >
            <Save size={17} />
            {saving ? "保存中..." : editingId ? "変更を保存" : "曲を登録する"}
          </button>
        </form>
      )}

      {/* 曲一覧 */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl bg-white p-10 text-center text-sm text-[#AE9DA7]">
            曲を読み込んでいます...
          </div>
        ) : filteredSongs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#E8DCE3] bg-white px-5 py-12 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6EAF1]">
              {showHistory ? (
                <Archive size={25} className="text-[#B47D9F]" />
              ) : (
                <Music2 size={25} className="text-[#B47D9F]" />
              )}
            </div>
            <p className="font-semibold text-[#75636E]">
              {search
                ? "曲が見つかりませんでした"
                : showHistory
                  ? "過去の曲はまだありません"
                  : "まだ曲が登録されていません"}
            </p>
            <p className="mt-2 text-xs text-[#AE9DA7]">
              {search
                ? "別のキーワードで検索してみてね。"
                : showHistory
                  ? "削除した曲はここに保存されるよ。"
                  : "「曲を追加」から最初の1曲を登録してみよう ♡"}
            </p>
          </div>
        ) : (
          filteredSongs.map((song) => (
            <div
              key={song.id}
              className="flex items-start gap-4 rounded-2xl border border-[#F0E9EC] bg-white p-4 sm:p-5"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAF5]">
                <Music2 size={22} className="text-[#9C86B5]" />
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="break-words font-semibold text-[#51434D]">
                  {song.title}
                </h3>
                <p className="mt-1 text-sm text-[#A18F99]">
                  {song.artist || "アーティスト未登録"}
                </p>

                {song.bpm !== null && (
                  <span className="mt-3 inline-block rounded-full bg-[#F8F0F4] px-3 py-1 text-xs font-medium text-[#B47D9F]">
                    ♩ {song.bpm} BPM
                  </span>
                )}

                {song.notes && (
                  <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-[#9E8D96]">
                    {song.notes}
                  </p>
                )}

                {showHistory && song.deleted_at && (
                  <p className="mt-2 text-xs text-[#AE9DA7]">
                    移動日：{new Date(song.deleted_at).toLocaleDateString("ja-JP")}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 gap-1">
                {showHistory ? (
                  <button
                    onClick={() => void handleRestore(song.id)}
                    aria-label={`${song.title}を復活`}
                    title="マイソングに復活"
                    className="rounded-full p-2 text-[#8FAE9B] hover:bg-[#F0F8F2]"
                  >
                    <RotateCcw size={18} />
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => openEditForm(song)}
                      aria-label={`${song.title}を編集`}
                      className="rounded-full p-2 text-[#A18BB0] hover:bg-[#F5F0F8]"
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      onClick={() => void handleDelete(song.id)}
                      aria-label={`${song.title}を削除`}
                      className="rounded-full p-2 text-[#C58E9B] hover:bg-[#FFF1F3]"
                    >
                      <Trash2 size={17} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
