"use client";

import { useEffect, useState } from "react";
import { tt, useLang } from "../lang";
import TicTacToe, {
  type TicTacToeDifficulty,
  type TicTacToeMode,
  type TicTacToeSize,
} from "./TicTacToe";

type Stage = "offline" | "size" | "mode" | "difficulty" | "game";

// Layar penutup saat koneksi tiba-tiba putus setelah user masuk ke web.
// Berisi game Tic Tac Toe offline. Tampil otomatis saat event "offline",
// hilang otomatis saat koneksi kembali ("online").
export default function OfflineGate() {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("offline");
  const [size, setSize] = useState<TicTacToeSize>(3);
  const [mode, setMode] = useState<TicTacToeMode>("friend");
  const [difficulty, setDifficulty] = useState<TicTacToeDifficulty>("easy");

  useEffect(() => {
    const goOffline = () => {
      setStage("offline");
      setOpen(true);
    };
    const goOnline = () => {
      setOpen(false);
      setStage("offline");
    };
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const pickSize = (value: TicTacToeSize) => {
    setSize(value);
    setStage("mode");
  };

  const pickMode = (value: TicTacToeMode) => {
    setMode(value);
    if (value === "bot") {
      setStage("difficulty");
    } else {
      setStage("game");
    }
  };

  const pickDifficulty = (value: TicTacToeDifficulty) => {
    setDifficulty(value);
    setStage("game");
  };

  return (
    <div className="offline-gate" role="dialog" aria-modal="true">
      <div className="offline-card">
        {stage === "offline" && (
          <>
            <p className="offline-eyebrow">
              {tt(lang, "Koneksi terputus", "Connection lost")}
            </p>
            <h2 className="offline-title">Sorry, ur offline</h2>
            <p className="offline-text">
              {tt(
                lang,
                "Kamu sedang offline. Sambungkan internet lagi untuk lanjut. Sementara itu, main Tic Tac Toe dulu yuk.",
                "You are offline. Reconnect to the internet to continue. Meanwhile, play Tic Tac Toe."
              )}
            </p>
            <div className="offline-actions">
              <button
                type="button"
                className="offline-btn offline-btn-primary"
                onClick={() => setStage("size")}
              >
                {tt(lang, "Main Tic Tac Toe Offline", "Play Offline Tic Tac Toe")}
              </button>
            </div>
          </>
        )}

        {stage === "size" && (
          <>
            <p className="offline-eyebrow">TIC TAC TOE OFFLINE</p>
            <h2 className="offline-title">
              {tt(lang, "Pilih ukuran papan", "Pick a board size")}
            </h2>
            <div className="offline-actions">
              {([3, 4, 5] as TicTacToeSize[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`offline-btn${value === 3 ? " offline-btn-primary" : ""}`}
                  onClick={() => pickSize(value)}
                >
                  {value}×{value}
                </button>
              ))}
              <button
                type="button"
                className="offline-btn offline-btn-back"
                onClick={() => setStage("offline")}
              >
                ← {tt(lang, "Kembali", "Back")}
              </button>
            </div>
          </>
        )}

        {stage === "mode" && (
          <>
            <p className="offline-eyebrow">
              {size}×{size}
            </p>
            <h2 className="offline-title">
              {tt(lang, "Main sama siapa?", "Play against who?")}
            </h2>
            <div className="offline-actions">
              <button
                type="button"
                className="offline-btn offline-btn-primary"
                onClick={() => pickMode("friend")}
              >
                {tt(lang, "Main sama teman", "Play with a friend")}
              </button>
              <button
                type="button"
                className="offline-btn offline-btn-primary"
                onClick={() => pickMode("bot")}
              >
                {tt(lang, "Main sama bot", "Play with a bot")}
              </button>
              <button
                type="button"
                className="offline-btn offline-btn-back"
                onClick={() => setStage("size")}
              >
                ← {tt(lang, "Kembali", "Back")}
              </button>
            </div>
          </>
        )}

        {stage === "difficulty" && (
          <>
            <p className="offline-eyebrow">
              {size}×{size} · BOT
            </p>
            <h2 className="offline-title">
              {tt(lang, "Pilih tingkat bot", "Pick bot difficulty")}
            </h2>
            <div className="offline-actions">
              <button
                type="button"
                className="offline-btn offline-btn-primary"
                onClick={() => pickDifficulty("easy")}
              >
                {tt(lang, "Bot gampang", "Easy bot")}
              </button>
              <button
                type="button"
                className="offline-btn offline-btn-primary"
                onClick={() => pickDifficulty("hard")}
              >
                {tt(lang, "Bot susah", "Hard bot")}
              </button>
              <button
                type="button"
                className="offline-btn offline-btn-back"
                onClick={() => setStage("mode")}
              >
                ← {tt(lang, "Kembali", "Back")}
              </button>
            </div>
          </>
        )}

        {stage === "game" && (
          <>
            <p className="offline-eyebrow">
              {size}×{size} ·{" "}
              {mode === "friend"
                ? tt(lang, "2 PEMAIN", "2 PLAYERS")
                : tt(
                    lang,
                    difficulty === "hard" ? "BOT SUSAH" : "BOT GAMPANG",
                    difficulty === "hard" ? "HARD BOT" : "EASY BOT"
                  )}
            </p>
            <TicTacToe
              lang={lang}
              size={size}
              mode={mode}
              difficulty={difficulty}
              onBack={() => setStage("size")}
            />
          </>
        )}
      </div>
    </div>
  );
}
