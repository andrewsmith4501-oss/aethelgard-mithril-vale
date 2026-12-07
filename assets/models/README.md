# Skeletal 3D glTF / GLB Models (`web-prototype/assets/models/`)

Aethelgard's `GLTFModelManager` automatically detects rigged `.glb` models placed in this folder, preserves their skeletons via `SkeletonUtils`, and plays their embedded `AnimationClip`s (`idle`, `walk`, `run`, `attack`, `fly`).

Drop any CC0 / Mixamo / Sketchfab / Quaternius `.glb` file here using these filenames to seamlessly upgrade entities with skeletal animations:

| Filename | Replaces |
| --- | --- |
| `alden_ranger.glb` | Alden the Grey Ranger (Wayfarer's Camp NPC) |
| `warhorse.glb` | Shadowmane Warhorse mount |
| `orc_warrior.glb` | Orc Marauders & Uruk Warlord |
| `elder_dragon.glb` | Vaeloryx the Fell-Drake |
| `balrog_boss.glb` | Durin's Echo (Balrog of Khazad-Vael) |

When a `.glb` file is not present, the engine smoothly falls back to its sculpted procedural 3D rigs with zero errors.
