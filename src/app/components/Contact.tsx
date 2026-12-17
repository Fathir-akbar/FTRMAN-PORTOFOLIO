"use client";

import Image from "next/image";
import { useRef } from "react";
import { siWhatsapp } from "simple-icons";
import Particles from "./Particles";
import Reveal from "./Reveal";
import TechText from "./TechText";
import { tt, useLang } from "../lang";

export default function Contact() {
  const lang = useLang();
  const sectionRef = useRef<HTMLElement | null>(null);

  return (
    <section
      ref={sectionRef}
      id="closing"
      className="relative z-10 overflow-hidden px-6 py-24 text-center"
    >
      <div className="absolute inset-0 -z-20 bg-[#050505]" aria-hidden="true">
        <div className="absolute inset-x-0 -top-[15%] h-[130%]">
          <Particles
            particleCount={220}
            particleColors={["#ffffff", "#ffa52d", "#ffc46b"]}
            moveParticlesOnHover
            particleHoverFactor={0.6}
            alphaParticles
            particleBaseSize={110}
            particleSpread={13}
            listenOn={sectionRef}
          />
        </div>
      </div>
      <Reveal>
        <div className="mx-auto mb-4 h-24 w-full max-w-2xl md:h-28">
          <TechText
            text="CONTACT ME!"
            color="#ffffff"
            accentColor="#ffa52d"
            fontSize={150}
            fontWeight={700}
            reveal="letter"
            sweep
            className="h-full w-full"
          />
        </div>
        <p className="mx-auto mb-8 max-w-xl text-white/70">
          {tt(lang, "Kami percaya bahwa setiap proyek adalah peluang untuk tumbuh bersama. Mari bekerja sama dan wujudkan ide Anda menjadi kenyataan!", "We believe every project is a chance to grow together. Let's work together and turn your idea into reality!")}
        </p>
        <div className="mb-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <a
            href="mailto:fathir.akbar123321@gmail.com"
            className="inline-flex items-center gap-3 rounded-full bg-white px-6 py-3 font-semibold text-black transition-colors hover:bg-accent"
          >
            <Image
              src="/images/email.jpeg"
              alt=""
              width={24}
              height={24}
              className="h-6 w-6 rounded-full object-cover"
            />
            {tt(lang, "Email Saya", "Email Me")} ↗
          </a>
          <a
            href="https://wa.me/6285719534353"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 rounded-full bg-white px-6 py-3 font-semibold text-black transition-colors hover:bg-accent"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-6 w-6"
              fill={`#${siWhatsapp.hex}`}
            >
              <path d={siWhatsapp.path} />
            </svg>
            WhatsApp ↗
          </a>
        </div>
      </Reveal>
    </section>
  );
}