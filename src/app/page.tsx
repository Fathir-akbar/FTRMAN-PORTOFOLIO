"use client";

import { useCallback, useState } from "react";
import Preloader from "./components/Preloader";
import Desktop from "./os/Desktop";

// Alur: intro lama (Preloader: loading -> opening video -> gate masuk) ->
// desktop FTRMAN OS. Desktop baru dipasang setelah pengunjung masuk, jadi
// desktop tidak pernah tampil sebelum intro selesai.
export default function Home() {
  const [entered, setEntered] = useState(false);
  const handleEnter = useCallback(() => setEntered(true), []);

  return (
    <>
      {entered ? <Desktop /> : null}
      <Preloader onEnter={handleEnter} />
    </>
  );
}
