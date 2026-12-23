"use client";
import { useFrame } from "@react-three/fiber";
import { tickClock } from "@/lib/simulation/clock";
import { useScene } from "./context";

/** Single place where the simulation clock advances (frame-rate independent). */
export function SimDriver() {
  const { sim, cinematicActive } = useScene();
  useFrame((_, dt) => {
    if (cinematicActive) return;
    tickClock(sim.current, dt);
  });
  return null;
}
