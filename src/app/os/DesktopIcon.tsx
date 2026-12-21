"use client";

import type { AppId } from "./apps";
import { APP_BY_ID } from "./apps";
import AppIcon from "./AppIcon";
import { pickLang } from "./data";
import { useLang } from "../lang";

type DesktopIconProps = {
  app: AppId;
  onOpen: (app: AppId, originEl?: HTMLElement | null) => void;
};

export default function DesktopIcon({ app, onOpen }: DesktopIconProps) {
  const lang = useLang();
  const def = APP_BY_ID[app];
  return (
    <button
      type="button"
      className="os-desktop-icon"
      onClick={(event) => onOpen(app, event.currentTarget)}
      onDoubleClick={(event) => onOpen(app, event.currentTarget)}
      title={pickLang(lang, def.name)}
    >
      <AppIcon app={app} size={52} />
      <span className="os-desktop-icon-label">{pickLang(lang, def.name)}</span>
    </button>
  );
}
