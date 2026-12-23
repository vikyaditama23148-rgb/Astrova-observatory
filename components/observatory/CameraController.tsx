"use client";
import { useCallback, useEffect, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { PLANET_BY_ID } from "@/data/planets";
import { FOCUS_DISTANCE_FACTOR } from "@/lib/camera/states";
import { SUN_VISUAL_RADIUS, visualRadius } from "@/lib/rendering/scale";
import { beginTransition, createTransition, stepCamera, userTookControl } from "@/lib/camera/transition";
import { useScene } from "./context";

const DEFAULT_DIR = new THREE.Vector3(0, 0.5, 0.86).normalize();
const DEFAULT_DISTANCE = 125;
const tmpFocus = new THREE.Vector3();

function bodyRadius(id: string | null): number {
  if (id === "sun") return SUN_VISUAL_RADIUS;
  if (id && id in PLANET_BY_ID) return visualRadius(PLANET_BY_ID[id as keyof typeof PLANET_BY_ID]);
  return 1;
}

function restoreCameraPose(
  camera: THREE.Camera,
  controls: ComponentRef<typeof OrbitControls> | null,
  saved: { pos: THREE.Vector3; target: THREE.Vector3; fov: number },
): void {
  camera.position.copy(saved.pos);
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = saved.fov;
    camera.updateProjectionMatrix();
  }
  if (controls) {
    controls.target.copy(saved.target);
    controls.update();
  }
}

export function CameraController({ disabled = false }: { disabled?: boolean }) {
  const { view, bodies, reducedMotion } = useScene();
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera);
  const transition = useRef(createTransition());
  const lastFocus = useRef(new THREE.Vector3());
  const follow = useRef(new THREE.Vector3());
  const savedPose = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; fov: number } | null>(null);
  const wasDisabled = useRef(false);

  // Snapshot and restore the exploration camera cleanly around cinematic mode.
  useEffect(() => {
    const c = controls.current;
    if (disabled && !wasDisabled.current) {
      wasDisabled.current = true;
      savedPose.current = {
        pos: camera.position.clone(),
        target: c ? c.target.clone() : new THREE.Vector3(),
        fov: camera instanceof THREE.PerspectiveCamera ? camera.fov : 45,
      };
    } else if (!disabled && wasDisabled.current) {
      wasDisabled.current = false;
      const saved = savedPose.current;
      if (saved) {
        restoreCameraPose(camera, c, saved);
        savedPose.current = null;
      }
      const body = view.planetId ? bodies.current.get(view.planetId) : undefined;
      if (body) body.getWorldPosition(lastFocus.current);
      else lastFocus.current.set(0, 0, 0);
    }
  }, [disabled, camera, bodies, view.planetId]);

  // Start a fly-to whenever the view state changes.
  useEffect(() => {
    if (disabled) return;
    const c = controls.current;
    if (!c) return;
    const t = transition.current;
    const body = view.planetId ? bodies.current.get(view.planetId) : undefined;
    const r = bodyRadius(view.planetId);
    const dir = new THREE.Vector3();
    let distance = 0, minD = 0, maxD = 0;

    switch (view.mode) {
      case "SOLAR_SYSTEM":
        dir.copy(DEFAULT_DIR); distance = DEFAULT_DISTANCE; minD = 12; maxD = 800;
        break;
      case "PLANET_FOCUS":
      case "PLANET_ORBIT":
        dir.copy(camera.position).sub(c.target).normalize();
        distance = r * FOCUS_DISTANCE_FACTOR[view.mode]; minD = r * 1.6; maxD = r * 14;
        break;
      case "POV_PLANET": {
        // "Space POV": camera beside the planet, offset along its orbital tangent, Sun visible to one side.
        if (body) {
          body.getWorldPosition(tmpFocus);
          const radial = tmpFocus.clone().setY(0).normalize();
          const tangent = new THREE.Vector3(-radial.z, 0, radial.x);
          dir.copy(tangent).multiplyScalar(0.94).add(new THREE.Vector3(0, 0.34, 0)).normalize();
        } else {
          dir.copy(DEFAULT_DIR);
        }
        distance = r * 4.2; minD = r * 1.6; maxD = r * 14;
        break;
      }
      case "FREE_SPACE":
        c.minDistance = 4; c.maxDistance = 900;
        t.active = false; t.centering = false;
        return;
    }
    beginTransition(t, c, { dir, distance, minD, maxD });
    if (body) body.getWorldPosition(lastFocus.current);
    else lastFocus.current.set(0, 0, 0);
  }, [view, bodies, camera, disabled]);

  // The user grabbing the controls (drag, wheel, pinch) ends the fly-to so it can never pull the zoom back.
  const handleStart = useCallback(() => {
    const c = controls.current;
    if (c) userTookControl(transition.current, c, camera);
  }, [camera]);

  useFrame((_, dt) => {
    if (disabled) return;
    const c = controls.current;
    if (!c || view.mode === "FREE_SPACE") return;
    const body = view.planetId ? bodies.current.get(view.planetId) : undefined;
    if (body) body.getWorldPosition(tmpFocus); else tmpFocus.set(0, 0, 0);

    // How far the focus moved this frame: the camera travels with it so a fast planet cannot outrun the camera.
    follow.current.copy(tmpFocus).sub(lastFocus.current);
    lastFocus.current.copy(tmpFocus);

    stepCamera(transition.current, c, camera, tmpFocus, body ? follow.current : null, dt, reducedMotion);
    c.update();
  });

  return <OrbitControls ref={controls} enabled={!disabled} makeDefault enableDamping dampingFactor={0.08} enablePan={false} rotateSpeed={0.6} zoomSpeed={0.8} onStart={handleStart} />;
}