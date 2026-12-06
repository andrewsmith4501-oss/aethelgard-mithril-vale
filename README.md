# Aethelgard: Chronicles of the Mithril Vale

A 3D first-person fantasy Action-RPG inspired by **Skyrim**, **Dungeons & Dragons**, and **J.R.R. Tolkien**.

This workspace delivers **both**:
1. **`web-prototype/`** — An immediately playable 3D WebGL2 (Three.js) vertical slice with procedural PBR normal/roughness maps, dynamic sky & day/night cycle, UnrealBloom post-processing, Skyrim-style sword/parry/magic/Dragon Shout combat, roaming Fell-Drake dragon, quests, and procedural orchestral + Foley Web Audio.
2. **`ue5-project/`** — An **Unreal Engine 5.8** AAA project foundation configured for **Lumen**, **Nanite**, **Virtual Shadow Maps**, **Volumetric Clouds**, **MetaSounds**, **Niagara**, **PCG**, and **GameplayAbilities**, complete with a one-click Python level generator and production-ready C++ reference code.
3. **`DESIGN_BIBLE.md`** — Full AAA world, combat, and UE 5.8 technical architecture blueprint.

---

## Quick Start 1: Play the 3D Game Right Now (Zero Install)
1. Double-click **`web-prototype/Play_Aethelgard.bat`** (uses Windows' built-in PowerShell HTTP server — no Node or Python required).
2. Your browser opens to `http://localhost:8085/`.
3. Choose your D&D × Tolkien lineage and click **ENTER THE MITHRIL VALE**.

### Controls
| Input | Action |
| --- | --- |
| `W A S D` | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| `Left Click` | 3-Hit Runed Longsword Combo (**Hold** for Charged Heavy Cleave) |
| `Right Click` | Cast Equipped Left-Hand Spell |
| `1 / 2 / 3 / 4` | Switch Spells (*Flame of Anor*, *Caradhras Frost*, *Eldritch Surge*, *Valar's Grace*) |
| `F` | Block / **Timed Perfect Parry** (staggers attacking enemies!) |
| `Q` | **Dragon Shout (`FUS · VALAR`)** — telekinetic shockwave blast |
| `E` | Interact (Talk to Alden, Claim Relics, Open Chests, Read Lore, Light Beacon) |
| `H` | Drink Health Potion |
| `T` | Advance Time of Day (+3 hours) |
| `Tab` / `Esc` | Open Character Grimoire (D&D Stats, Level-Up Boons, Inventory, Audio) |

---

## Quick Start 2: Open the Unreal Engine 5.8 AAA Project
1. Double-click **`ue5-project/Aethelgard.uproject`** (opens in your installed **Unreal Engine 5.8**).
2. Wait for initial DX12/Lumen shader compilation.
3. In the Unreal Editor top menu bar, click **Aethelgard → Build Mithril Vale Starter Level (Lumen + Sky)** (or run `import build_mithril_vale; build_mithril_vale.build_level()` in the Python console).
4. Press **Alt + P** (Play in Editor) to explore the Lumen-lit Mithril Vale foundation!
5. *(Optional for C++)*: Install Visual Studio with the *Game Development with C++* workload to compile the classes in `ue5-project/Source_Reference_CPP/`.
