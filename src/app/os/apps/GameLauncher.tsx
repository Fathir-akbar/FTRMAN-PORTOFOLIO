"use client";

import Image from "next/image";
import { GAMES, pickLang } from "../data";
import { tt, useLang } from "../../lang";

type GameLauncherProps = {
  onLaunch: () => void;
  running: boolean;
};

export default function GameLauncher({ onLaunch, running }: GameLauncherProps) {
  const lang = useLang();

  return (
    <div className="os-game-list">
      {GAMES.map((game) => (
        <article key={game.id} className="os-game-card">
          <div className="os-game-shot">
            <Image
              src={game.image}
              alt={game.title}
              fill
              sizes="(min-width: 720px) 380px, 90vw"
              className="object-cover"
            />
            <span className="os-game-shot-tag">{pickLang(lang, game.tagline)}</span>
          </div>
          <div className="os-game-info">
            <h2 className="os-h2">{game.title}</h2>
            <p className="os-body">{pickLang(lang, game.description)}</p>
            <div className="os-row os-gap-6 os-wrap">
              {game.tags.map((tag) => (
                <span key={tag} className="os-chip os-chip-soft">
                  {tag}
                </span>
              ))}
            </div>
            <div className="os-row os-gap-8 os-wrap os-mt-12">
              <button
                type="button"
                className="os-btn os-btn-primary os-btn-play"
                onClick={onLaunch}
              >
                {running
                  ? tt(lang, "Sedang dimainkan", "Now playing")
                  : tt(lang, "Mainkan", "Play")}{" "}
                ▶
              </button>
              <span className="os-note os-mb-0">
                {tt(lang, "Dibuka layar penuh (mode imersif).", "Opens full screen (immersive mode).")}
              </span>
            </div>
          </div>
        </article>
      ))}

      <div className="os-card os-game-help">
        <h3 className="os-h2">{tt(lang, "Kontrol", "Controls")}</h3>
        <ul className="os-list os-controls-list">
          <li>
            <span className="os-kbd">A</span> <span className="os-kbd">D</span> /{" "}
            <span className="os-kbd">←</span> <span className="os-kbd">→</span>{" "}
            {tt(lang, "jalan", "walk")}
          </li>
          <li>
            <span className="os-kbd">E</span> / <span className="os-kbd">F</span>{" "}
            {tt(lang, "interaksi", "interact")}
          </li>
          <li>
            <span className="os-kbd">Esc</span> {tt(lang, "menu pause", "pause menu")}
          </li>
          <li>
            {tt(lang, "Di HP: tombol sentuh muncul saat layar landscape.", "On mobile: touch buttons appear in landscape.")}
          </li>
        </ul>
        <p className="os-note">
          {tt(
            lang,
            "Tutup game lewat menu pause (Keluar) untuk kembali ke menu Games dan desktop.",
            "Exit the game from the pause menu (Exit) to return to the Games menu and desktop."
          )}
        </p>
      </div>
    </div>
  );
}
