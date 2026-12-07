# Unreal Engine 5.8 — Quixel Megascans & Niagara VFX Guide

Your Unreal Engine 5.8 project (`Aethelgard.uproject`) now ships with **real compiled binary assets** generated directly by Unreal Engine 5.8:

## 1. Compiled Maps (`ue5-project/Content/Maps/`)
- **`L_MithrilVale.umap`** — Open highland valley with Lumen GI, Volumetric Clouds, Watchtower of Caras-Vael, Mirror-Mere Lake, Elven Ruins, Seven Waystones, and Alpine Forest.
- **`L_MinesOfKhazadVael.umap`** — Subterranean Dwarven dungeon featuring 12 colossal Mithril-veined pillars, the narrow Bridge of Khazad-Vael over a Lumen-lit molten lava chasm, Niagara VFX emitters, and the Balrog's Abyssal Forge Arena.

## 2. Drop-In Quixel Megascans / Fab PBR Materials (`ue5-project/Content/Materials/`)
We pre-built a parameterized Master PBR Material (**`M_Megascans_Master_PBR`**) plus 3 Material Instances already applied across your architecture:
- `MI_Megascans_DwarvenGranite`
- `MI_Megascans_CliffRock`
- `MI_Megascans_ElvenStone`

**To upgrade any surface to photorealistic 4K/8K Megascans in 30 seconds:**
1. Open `Aethelgard.uproject` in Unreal Engine 5.8 and open **Window → Fab** (built into UE 5.8).
2. Download any free Quixel Megascans surface (e.g., *Nordic Mossy Cliff*, *Medieval Stone Wall*, *Dark Basalt Granite*).
3. Double-click `MI_Megascans_CliffRock` (or `MI_Megascans_DwarvenGranite`) and drag the downloaded Megascans **Albedo** and **Normal** textures into `Megascans_Albedo` and `Megascans_Normal` — every wall, pillar, and cliff updates instantly with Nanite & Lumen GI!

## 3. Compiled Niagara VFX Systems (`ue5-project/Content/VFX/`)
- `NS_CampfireEmbers.uasset` — Rising ember sparks for campfires & Dwarven forge braziers.
- `NS_MithrilRunes.uasset` — Floating arcane cyan motes for Waystones & the Mithril Heart.
- `NS_KhazadLavaSparks.uasset` — Rising volcanic ash & lava cinders above the Khazad-Vael chasm.
- `NS_DragonFireBreath.uasset` — GPU fluid/fire emitter container for Vaeloryx the Fell-Drake.
