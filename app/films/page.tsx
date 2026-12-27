import type { Metadata } from "next";
import { RemotionFilmsStudio } from "@/components/remotion/RemotionFilmsStudio";
import "./films.css";

export const metadata: Metadata = {
  title: "Astrova Films — Remotion Cinematic Studio",
  description:
    "Halaman publik terpisah untuk meninjau komposisi film dokumenter Remotion Astrova Observatory secara interaktif.",
};

export default function FilmsPage() {
  return <RemotionFilmsStudio />;
}
