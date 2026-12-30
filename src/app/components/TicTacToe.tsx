"use client";

import { useEffect, useMemo, useState } from "react";
import { tt, type Lang } from "../lang";

export type TicTacToeSize = 3 | 4 | 5;
export type TicTacToeMode = "friend" | "bot";
export type TicTacToeDifficulty = "easy" | "hard";

type Mark = "X" | "O";
type Cell = Mark | null;

type Result = {
  winner: Mark | "draw";
  line: number[];
} | null;

const DIRS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/** 3x3 butuh 3 sejajar, 4x4 dan 5x5 butuh 4 sejajar. */
export function winLengthFor(size: TicTacToeSize): number {
  return size === 3 ? 3 : 4;
}

function findWinLine(
  board: Cell[],
  size: number,
  winLen: number,
  index: number,
  player: Mark
): number[] | null {
  const row = Math.floor(index / size);
  const col = index % size;
  for (const [dr, dc] of DIRS) {
    const line = [index];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (
        r >= 0 &&
        r < size &&
        c >= 0 &&
        c < size &&
        board[r * size + c] === player
      ) {
        line.push(r * size + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= winLen) return line;
  }
  return null;
}

function applyMove(
  board: Cell[],
  size: TicTacToeSize,
  winLen: number,
  index: number,
  player: Mark
): { board: Cell[]; result: Result } {
  const next = board.slice();
  next[index] = player;
  const line = findWinLine(next, size, winLen, index, player);
  if (line) return { board: next, result: { winner: player, line } };
  if (next.every((cell) => cell !== null)) {
    return { board: next, result: { winner: "draw", line: [] } };
  }
  return { board: next, result: null };
}

function emptyCells(board: Cell[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < board.length; i++) if (!board[i]) out.push(i);
  return out;
}

function findWinningMoves(
  board: Cell[],
  size: number,
  winLen: number,
  player: Mark
): number[] {
  const moves: number[] = [];
  for (const i of emptyCells(board)) {
    const next = board.slice();
    next[i] = player;
    if (findWinLine(next, size, winLen, i, player)) moves.push(i);
  }
  return moves;
}

function allWindows(size: number, winLen: number): number[][] {
  const windows: number[][] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of DIRS) {
        const endR = r + dr * (winLen - 1);
        const endC = c + dc * (winLen - 1);
        if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;
        const w: number[] = [];
        for (let k = 0; k < winLen; k++) {
          w.push((r + dr * k) * size + (c + dc * k));
        }
        windows.push(w);
      }
    }
  }
  return windows;
}

// Skor untuk satu jendela sejajar: makin panjang rangkaian sendiri, makin besar.
const LINE_SCORE = [0, 1, 12, 120, 1500, 20000];

function evaluateBoard(
  board: Cell[],
  windows: number[][],
  me: Mark,
  opp: Mark
): number {
  let score = 0;
  for (const w of windows) {
    let mine = 0;
    let theirs = 0;
    for (const idx of w) {
      if (board[idx] === me) mine++;
      else if (board[idx] === opp) theirs++;
    }
    if (mine > 0 && theirs === 0) score += LINE_SCORE[mine];
    else if (theirs > 0 && mine === 0) score -= LINE_SCORE[theirs] * 1.05;
  }
  return score;
}

function hasNeighbor(board: Cell[], size: number, index: number): boolean {
  const row = Math.floor(index / size);
  const col = index % size;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      if (board[r * size + c]) return true;
    }
  }
  return false;
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** Bot gampang: hampir selalu asal pilih, kadang-kadang saja menang/menahan. */
function pickEasyMove(
  board: Cell[],
  size: number,
  winLen: number,
  empties: number[]
): number {
  const wins = findWinningMoves(board, size, winLen, "O");
  if (wins.length > 0 && Math.random() < 0.25) return pickRandom(wins);
  const blocks = findWinningMoves(board, size, winLen, "X");
  if (blocks.length > 0 && Math.random() < 0.2) return pickRandom(blocks);
  return pickRandom(empties);
}

/** Bot susah: ambil kemenangan, tahan lawan, lalu pilih langkah dengan skor terbaik. */
function pickHardMove(
  board: Cell[],
  size: number,
  winLen: number,
  empties: number[]
): number {
  const wins = findWinningMoves(board, size, winLen, "O");
  if (wins.length > 0) return wins[0];

  const blocks = findWinningMoves(board, size, winLen, "X");
  const windows = allWindows(size, winLen);
  const center = (size - 1) / 2;

  const centerBonus = (index: number) => {
    const row = Math.floor(index / size);
    const col = index % size;
    const dist = Math.abs(row - center) + Math.abs(col - center);
    return Math.max(0, size - dist) * 0.6;
  };

  const scoreMove = (index: number) => {
    const next = board.slice();
    next[index] = "O";
    return (
      evaluateBoard(next, windows, "O", "X") +
      centerBonus(index) +
      Math.random() * 0.4
    );
  };

  let candidates = empties.filter((i) => hasNeighbor(board, size, i));
  if (candidates.length === 0) candidates = empties;

  if (blocks.length > 0) {
    // Ada ancaman lawan: wajib tahan. Kalau lebih dari satu, pilih yang terbaik.
    candidates = blocks;
  }

  let best = candidates[0];
  let bestScore = -Infinity;
  for (const index of candidates) {
    const score = scoreMove(index);
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  }
  return best;
}

function pickBotMove(
  board: Cell[],
  size: TicTacToeSize,
  winLen: number,
  difficulty: TicTacToeDifficulty
): number | null {
  const empties = emptyCells(board);
  if (empties.length === 0) return null;
  return difficulty === "hard"
    ? pickHardMove(board, size, winLen, empties)
    : pickEasyMove(board, size, winLen, empties);
}

type TicTacToeProps = {
  lang: Lang;
  size: TicTacToeSize;
  mode: TicTacToeMode;
  difficulty: TicTacToeDifficulty;
  onBack: () => void;
};

export default function TicTacToe({
  lang,
  size,
  mode,
  difficulty,
  onBack,
}: TicTacToeProps) {
  const winLen = winLengthFor(size);
  const [board, setBoard] = useState<Cell[]>(() =>
    Array<Cell>(size * size).fill(null)
  );
  const [turn, setTurn] = useState<Mark>("X");
  const [result, setResult] = useState<Result>(null);
  const botThinking = mode === "bot" && turn === "O" && !result;

  // Reset papan tiap ukuran/mode berganti.
  useEffect(() => {
    setBoard(Array<Cell>(size * size).fill(null));
    setTurn("X");
    setResult(null);
  }, [size, mode, difficulty]);

  // Giliran bot.
  useEffect(() => {
    if (mode !== "bot" || turn !== "O" || result) return;
    const delay = difficulty === "hard" ? 420 : 320;
    const timer = window.setTimeout(() => {
      const move = pickBotMove(board, size, winLen, difficulty);
      if (move === null) return;
      const applied = applyMove(board, size, winLen, move, "O");
      setBoard(applied.board);
      if (applied.result) {
        setResult(applied.result);
      } else {
        setTurn("X");
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [board, turn, mode, difficulty, size, winLen, result]);

  const handleClick = (index: number) => {
    if (result || board[index]) return;
    if (mode === "bot" && turn === "O") return;
    const applied = applyMove(board, size, winLen, index, turn);
    setBoard(applied.board);
    if (applied.result) {
      setResult(applied.result);
    } else {
      setTurn(turn === "X" ? "O" : "X");
    }
  };

  const reset = () => {
    setBoard(Array<Cell>(size * size).fill(null));
    setTurn("X");
    setResult(null);
  };

  const winSet = useMemo(() => new Set(result?.line ?? []), [result]);

  const statusText = (() => {
    if (result) {
      if (result.winner === "draw") return tt(lang, "Seri!", "Draw!");
      const who = result.winner;
      if (mode === "bot") {
        return who === "X"
          ? tt(lang, "Kamu menang!", "You win!")
          : tt(lang, "Bot menang!", "Bot wins!");
      }
      return tt(lang, `${who} menang!`, `${who} wins!`);
    }
    if (mode === "bot") {
      return turn === "X"
        ? tt(lang, "Giliran kamu (X)", "Your turn (X)")
        : tt(lang, "Bot sedang mikir...", "Bot is thinking...");
    }
    return tt(lang, `Giliran ${turn}`, `${turn}'s turn`);
  })();

  return (
    <div className="ttt">
      <p className="ttt-status" aria-live="polite">
        {statusText}
      </p>
      <div
        className="ttt-board"
        data-size={size}
        style={{ ["--ttt-size" as string]: size }}
      >
        {board.map((cell, index) => {
          const disabled =
            !!cell || !!result || (mode === "bot" && turn === "O");
          const cls = [
            "ttt-cell",
            cell === "X" ? "ttt-cell-x" : "",
            cell === "O" ? "ttt-cell-o" : "",
            winSet.has(index) ? "ttt-cell-win" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={index}
              type="button"
              className={cls}
              disabled={disabled}
              aria-label={`${tt(lang, "Kotak", "Cell")} ${index + 1}`}
              onClick={() => handleClick(index)}
            >
              {cell ?? ""}
            </button>
          );
        })}
      </div>
      <p className="ttt-rule">
        {tt(
          lang,
          `${size}×${size} · menang ${winLen} sejajar`,
          `${size}×${size} · win with ${winLen} in a row`
        )}
      </p>
      <div className="offline-actions-row">
        <button type="button" className="offline-btn offline-btn-primary" onClick={reset}>
          {tt(lang, "Main lagi", "Play again")}
        </button>
        <button type="button" className="offline-btn" onClick={onBack}>
          {tt(lang, "Ganti pilihan", "Change options")}
        </button>
      </div>
    </div>
  );
}
