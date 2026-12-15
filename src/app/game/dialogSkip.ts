// Tombol "skip" kecil di kotak dialog + peringatan "skip?" sebelum adegan
// diloncati. Dipakai semua scene yang punya dialog, supaya tombolnya sama.
//
// Cara pakai di scene:
//   this.skip = createSkipUi(this, {
//     x: boxX + 6, y: boxY + boxH - 3, depth: 20,
//     onSkip: () => this.closeDialog(),
//   });
//   // masukkan this.skip.button ke container dialog
//   // di update: kalau this.skip.isOpen(), panggil this.skip.handleKeys()
//   //            lalu berhenti (jangan lanjutkan dialog).
//   // saat dialog ditutup: this.skip.destroy().

import Phaser from "phaser";
import { t } from "../lang";

export type SkipUi = {
  /** Objek tombol; masukkan ke container dialog supaya ikut hancur. */
  button: Phaser.GameObjects.GameObject[];
  /** Peringatan "skip?" sedang terbuka? */
  isOpen(): boolean;
  /** Baca tombol W/S/F saat peringatan terbuka. true = input sudah dipakai. */
  handleKeys(): boolean;
  /** Hapus tombol dan peringatannya (panggil saat dialog ditutup). */
  destroy(): void;
};

type SkipOptions = {
  x: number;
  y: number;
  /** Kedalaman panel peringatan (harus di atas kotak dialog). */
  depth?: number;
  /** Ukuran tulisan "skip" di kotak dialog. */
  fontSize?: number;
  /** Dipanggil saat pemain memilih "ya, skip". */
  onSkip: () => void;
};

export function createSkipUi(scene: Phaser.Scene, opts: SkipOptions): SkipUi {
  const fontSize = opts.fontSize ?? 9;
  const keyboard = scene.input.keyboard;
  const keyW = keyboard?.addKey("W", false);
  const keyS = keyboard?.addKey("S", false);
  const keyF = keyboard?.addKey("F", false);

  let confirm: Phaser.GameObjects.Container | undefined;
  let rows: Phaser.GameObjects.Text[] = [];
  let cursor: Phaser.GameObjects.Text | undefined;
  let index = 1; // mulai di "batal": tidak langsung meloncati adegan
  let closed = false;

  const label = scene.add
    .text(opts.x, opts.y, t("skip", "skip"), {
      fontFamily: "Arial, Helvetica, sans-serif",
      fontStyle: "bold",
      fontSize: `${fontSize}px`,
      color: "#9fb3c8",
      stroke: "#0b1220",
      strokeThickness: 2,
    })
    .setOrigin(0, 1)
    .setResolution(6);
  label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

  const hit = scene.add
    .rectangle(opts.x - 2, opts.y - fontSize / 2 - 2, fontSize * 4, fontSize + 8, 0xffffff, 0)
    .setOrigin(0, 0.5)
    .setInteractive({ useHandCursor: true });
  hit.on("pointerdown", () => openConfirm());

  const refresh = () => {
    rows.forEach((row, i) => {
      row.setColor(i === index ? "#ffffff" : "#b8c2cf");
    });
    const row = rows[index];
    if (cursor && row) cursor.y = row.y;
  };

  const closeConfirm = () => {
    confirm?.destroy();
    confirm = undefined;
    rows = [];
    cursor = undefined;
    index = 1;
  };

  const choose = () => {
    const wantSkip = index === 0;
    closeConfirm();
    if (wantSkip && !closed) opts.onSkip();
  };

  const openConfirm = () => {
    if (closed || confirm) return;
    const view = scene.cameras.main.worldView;
    const w = Math.min(view.width - 30, 300);
    const h = 132;
    const items: Phaser.GameObjects.GameObject[] = [];

    // Gelapkan layar dulu; klik di sini tidak melanjutkan dialog.
    const dim = scene.add
      .rectangle(0, 0, view.width + 40, view.height + 40, 0x000000, 0.55)
      .setOrigin(0.5, 0.5)
      .setInteractive();
    items.push(dim);

    const panel = scene.add.graphics();
    panel.fillStyle(0x0b1220, 0.96);
    panel.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    panel.lineStyle(2, 0xffd08a, 0.95);
    panel.strokeRoundedRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 8);
    items.push(panel);

    items.push(
      scene.add
        .text(0, -h / 2 + 19, "skip?", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "17px",
          color: "#ffd08a",
        })
        .setOrigin(0.5, 0.5)
        .setResolution(6)
    );

    // Teks kecil: kenapa adegan ini sebaiknya tidak diloncati.
    const small = scene.add
      .text(
        -w / 2 + 12,
        -h / 2 + 32,
        t(
          "apakah anda yakin ingin skip? karena adegan ini tidak bisa diulang secara langsung",
          "are you sure you want to skip? this scene cannot be replayed directly"
        ),
        {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "9px",
          color: "#c9d4e2",
          wordWrap: { width: w - 24 },
          lineSpacing: 2,
        }
      )
      .setOrigin(0, 0)
      .setResolution(6);
    items.push(small);

    const options = [t("ya, skip", "yes, skip"), t("batal", "cancel")];
    const rowH = 20;
    const firstY = h / 2 - 40;
    rows = options.map((text, i) => {
      const row = scene.add
        .text(-w / 2 + 34, firstY + i * rowH, text, {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "12px",
          color: "#ffffff",
        })
        .setOrigin(0, 0.5)
        .setResolution(6);
      row.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const rowHit = scene.add
        .rectangle(-w / 2 + 16, firstY + i * rowH, w - 32, rowH, 0xffffff, 0)
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true });
      rowHit.on("pointerdown", () => {
        index = i;
        choose();
      });
      items.push(rowHit);
      items.push(row);
      return row;
    });

    cursor = scene.add
      .text(-w / 2 + 18, firstY, "\u25b6", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "9px",
        color: "#ffd08a",
      })
      .setOrigin(0, 0.5)
      .setResolution(6);
    items.push(cursor);

    items.push(
      scene.add
        .text(w / 2 - 10, h / 2 - 4, t("[W/S] pilih", "[W/S] choose"), {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "8px",
          color: "#9fb3c8",
        })
        .setOrigin(1, 1)
        .setResolution(6)
    );

    confirm = scene.add
      .container(view.centerX, view.centerY, items)
      .setDepth((opts.depth ?? 20) + 10);
    refresh();
  };

  return {
    button: [hit, label],
    isOpen: () => !!confirm,
    handleKeys: () => {
      if (!confirm) return false;
      const up = !!keyW && Phaser.Input.Keyboard.JustDown(keyW);
      const down = !!keyS && Phaser.Input.Keyboard.JustDown(keyS);
      if (up || down) {
        index = index === 0 ? 1 : 0;
        refresh();
      }
      if (keyF && Phaser.Input.Keyboard.JustDown(keyF)) choose();
      return true;
    },
    destroy: () => {
      closed = true;
      closeConfirm();
      label.destroy();
      hit.destroy();
    },
  };
}
