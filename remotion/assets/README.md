# Remotion Assets Directory

To avoid duplicating ~90 MB of textures and audio files already tracked in `public/`, Remotion accesses Astrova Observatory's canonical assets via `staticFile(...)` (configured with `Config.setPublicDir("./public")` in `remotion.config.ts`):

- **Audio**:
  - `public/audio/spacedock.mp3` — *Spacedock* by primalhousemusic (Film I — 141.662s)
  - `public/audio/infinite-space.mp3` — *Infinite Space* by Clavier-Music (Film II — 175.229s)
- **Images / Textures**:
  - `public/textures/*.jpg` & `public/textures/saturn_ring.png` (NASA / Solar System Scope CC BY 4.0)
- **Footage**:
  - Reserved for optional pre-rendered captures in `remotion/assets/footage/` if hardware encoding workflows use captured plates.
