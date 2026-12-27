# Patangbazi — Telugu Sankranti Kite Duel

> An authentic, challenging 2D Indian kite-fighting game celebrating **Bhogi, Makara Sankranti & Kanuma** in the Telugu states—featuring animated rooftop kite flyers, angry neighbor reactions when you cut their kite, real wind drift, live altitude tracking, bird-flock thread hazards, Nadaswaram & Dappu synthesized audio, and 8 progressive levels with unlockable traditional kites.

**Live Playable Link:** `[(https://patangbazi-kite-duel-repo.onrender.com/)]`

---

## 1. Project Overview & Objectives
**Patangbazi: Sankranti Duel** captures the genuine joy and rooftop rivalry of Sankranti in Andhra Pradesh and Telangana. Standing on a decorated *meda* (terrace) strung with mango-leaf & marigold *toranalu*, you fly traditional kites (*Tukkal*, *Chil*, *Addhi*, *Pauna*) against rival neighbors across 8 increasingly difficult levels.

---

## 2. Authentic Festival Theme & Animations
- **Animated Rooftop Kite-Flyers:** Your character stands on the center terrace—their lead hand dynamically tracks your kite and pumps back and forth when you pull *Kheench*, while their other hand winds the rotating *firki* spool.
- **Angry Neighbor Reactions:** Four rival flyers stand on the neighboring left and right rooftops. Whenever you slice a neighbor's kite, they turn directly toward you with furrowed brows, wave their fist, and shout Telugu rivalry quips (*"Ayyo! Na patang!"*, *"Chusko ra!"*, *"Malli chuddam!"*).
- **Telugu Sankranti Atmosphere:** Distant temple *gopurams*, Bhogi *manta* morning bonfire glow, *muggulu* parapet borders, mango-leaf *toranalu*, and procedural **Nadaswaram** (Carnatic Mohanam) & **Dappu** drum sound effects.

---

## 3. Gameplay Mechanics & 8-Level Progression
- **8 Progressive Levels:** *Bhogi Morning → Meda Terrace → Bazar Street → Noon Gusts → Gali Rivals → Sandhya Pech → Kanuma Clash → Sankranti Finale*.
- **Authentic Unlockable Kites:** Start with **Tukkal** (Level 1) and unlock **Chil** (Level 2), **Addhi** (Level 3), and **Pauna** (Level 4) with realistic size, thread (*Cotton Saddi* to *Heavy Manja*), and wind specs.
- **Tactical Difficulty:** Rival flyers actively counter-pull during *pech* clashes, wind gusts carry your kite downwind, and multi-flock birds force you to read the altitude ruler and duck down to protect your **Thread Health**.

---

## 4. Technology Stack & Project Structure
- **Core:** Vanilla JavaScript (ES6 Modules), HTML5 `<canvas>` (DPR-scaled), CSS3
- **Audio:** Native Web Audio API (Nadaswaram reed synthesis, Dappu drum, ambient wind, bird warnings)
- **Assets:** Custom illustrated kite thumbnails (`assets/kites/*.jpg`) + procedural skeletal character animation

```text
patangbazi-kite-duel/
├── index.html
├── LICENSE
├── README.md
├── .gitignore
├── assets/kites/          # tukkal.jpg, chil.jpg, addhi.jpg, pauna.jpg
├── docs/screenshots/      # Add your gameplay screenshots here
└── src/
    ├── css/styles.css
    └── js/
        ├── config.js      # 8 Telugu Sankranti levels, 4 real kites, Telugu quips
        ├── audio.js       # Nadaswaram, Dappu, wind breeze & angry grumble synth
        ├── physics.js     # Wind drift, altitude meters & Pech line intersection
        ├── entities.js    # RooftopFlyer, PlayerKite, RivalKite, BirdFlock, FX
        ├── renderer.js    # Animated flyers, angry glares, gopurams, toranalu & kites
        ├── game.js        # 8-level progression, counter-pull AI & bird hazards
        └── main.js        # Level/kite unlock UI & keyboard/pointer/touch input
```

---

## 5. Installation, Setup & Deployment
```bash
git clone https://github.com/<your-username>/patangbazi-kite-duel.git
cd patangbazi-kite-duel
python3 -m http.server 8000
# Open http://localhost:8000
```
Deploy in 2 minutes via **GitHub Pages** (`Settings → Pages → Deploy from main / root`) and verify in an incognito browser tab.

---

## 6. Screenshots & Credits
## Screenshots
![Menu](docs/screenshots/screen1.png)
![Gameplay](docs/screenshots/screen2.png)
![Result](docs/screenshots/screen3.png). All audio and character/skyline animations are procedurally crafted with Web Audio API and HTML5 Canvas 2D; kite artwork is bundled in `assets/kites/`. Released under the [MIT License](LICENSE).
