"use client";

import GameLauncher from "./GameLauncher";
import { tt, useLang } from "../../lang";

type GamesAppProps = {
  onLaunchGame: () => void;
  gameRunning: boolean;
};

export default function GamesApp({ onLaunchGame, gameRunning }: GamesAppProps) {
  const lang = useLang();
  return (
    <div className="os-app">
      <header className="os-app-head">
        <div>
          <h1 className="os-h1">FTRMAN Launcher</h1>
          <p className="os-sub">
            {tt(lang, "Pilih game, lalu tekan Mainkan.", "Pick a game, then press Play.")}
          </p>
        </div>
      </header>
      <GameLauncher onLaunch={onLaunchGame} running={gameRunning} />
    </div>
  );
}
