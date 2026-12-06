"""
Aethelgard: Chronicles of the Mithril Vale — Unreal Engine 5.8 AAA Level & PBR Material Builder
Builds real binary PBR Materials (/Game/Materials/*) and the Lumen/Nanite-ready level (/Game/Maps/L_MithrilVale).
Can be executed headlessly via UnrealEditor-Cmd.exe OR from the Unreal Editor menu: Aethelgard -> Build Mithril Vale Starter Level.
"""
import math
import unreal


def _create_pbr_material(name, base_rgba, roughness=0.65, metallic=0.0, emissive_rgba=None, emissive_boost=0.0):
    pkg_path = "/Game/Materials"
    asset_path = f"{pkg_path}/{name}"
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        return unreal.EditorAssetLibrary.load_asset(asset_path)

    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    mat_factory = unreal.MaterialFactoryNew()
    mat = asset_tools.create_asset(name, pkg_path, unreal.Material, mat_factory)
    if not mat:
        return None

    mel = unreal.MaterialEditingLibrary

    # Base Color Vector3/Constant4
    base_node = mel.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -380, -140)
    base_node.set_editor_property("constant", unreal.LinearColor(*base_rgba))
    mel.connect_material_property(base_node, "", unreal.MaterialProperty.MP_BASE_COLOR)

    # Roughness
    rough_node = mel.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, 40)
    rough_node.set_editor_property("r", float(roughness))
    mel.connect_material_property(rough_node, "", unreal.MaterialProperty.MP_ROUGHNESS)

    # Metallic
    metal_node = mel.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, 140)
    metal_node.set_editor_property("r", float(metallic))
    mel.connect_material_property(metal_node, "", unreal.MaterialProperty.MP_METALLIC)

    # Emissive (feeds directly into UE 5.8 Lumen Global Illumination!)
    if emissive_rgba and emissive_boost > 0.0:
        em_col = mel.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -540, 280)
        em_col.set_editor_property("constant", unreal.LinearColor(*emissive_rgba))
        em_mul = mel.create_material_expression(mat, unreal.MaterialExpressionMultiply, -280, 280)
        em_mul.set_editor_property("const_b", float(emissive_boost))
        mel.connect_material_expressions(em_col, "", em_mul, "A")
        mel.connect_material_property(em_mul, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)

    mel.recompile_material(mat)
    unreal.EditorAssetLibrary.save_asset(asset_path)
    return mat


def _spawn_mesh(mesh_path, loc, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0), material=None, label="Mesh", folder="MithrilVale"):
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    actor = actor_sub.spawn_actor_from_class(
        unreal.StaticMeshActor,
        unreal.Vector(*loc),
        unreal.Rotator(*rot)
    )
    mesh = unreal.EditorAssetLibrary.load_asset(mesh_path)
    if mesh:
        actor.static_mesh_component.set_static_mesh(mesh)
    if material:
        actor.static_mesh_component.set_material(0, material)
    actor.set_actor_scale3d(unreal.Vector(*scale))
    actor.set_actor_label(label)
    actor.set_folder_path(folder)
    return actor


def build_level():
    level_path = "/Game/Maps/L_MithrilVale"
    unreal.log("[Aethelgard] Creating AAA PBR Materials for Lumen/Nanite...")

    # Generate PBR Materials
    m_grass = _create_pbr_material("M_AlpineGrass", (0.14, 0.25, 0.11, 1.0), roughness=0.90, metallic=0.0)
    m_marble = _create_pbr_material("M_ElvenMarble", (0.76, 0.75, 0.72, 1.0), roughness=0.48, metallic=0.06)
    m_rock = _create_pbr_material("M_GranitePeak", (0.24, 0.26, 0.30, 1.0), roughness=0.84, metallic=0.04)
    m_water = _create_pbr_material("M_MirrorMereWater", (0.05, 0.18, 0.28, 1.0), roughness=0.06, metallic=0.18)
    m_pine = _create_pbr_material("M_AlpinePine", (0.08, 0.19, 0.10, 1.0), roughness=0.86, metallic=0.0)
    m_bark = _create_pbr_material("M_AncientBark", (0.18, 0.12, 0.08, 1.0), roughness=0.92, metallic=0.0)
    m_mithril = _create_pbr_material("M_MithrilRuneGlow", (0.45, 0.90, 1.0, 1.0), roughness=0.15, metallic=0.85,
                                     emissive_rgba=(0.22, 0.78, 1.0, 1.0), emissive_boost=18.0)
    m_beacon = _create_pbr_material("M_BeaconFireGlow", (1.0, 0.68, 0.22, 1.0), roughness=0.2, metallic=0.1,
                                    emissive_rgba=(1.0, 0.55, 0.12, 1.0), emissive_boost=32.0)

    unreal.log("[Aethelgard] Generating AAA Lumen Level: " + level_path)
    level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    level_sub.new_level(level_path)

    # 1. AAA Sky, Sun, Volumetric Clouds & Fog (Lumen GI)
    sun = actor_sub.spawn_actor_from_class(
        unreal.DirectionalLight,
        unreal.Vector(0, 0, 1500),
        unreal.Rotator(-24.0, -38.0, 0.0)
    )
    sun.set_actor_label("Sun_Anor")
    sun.set_folder_path("Atmosphere")
    sun_comp = sun.get_component_by_class(unreal.DirectionalLightComponent)
    sun_comp.set_editor_property("intensity", 11.0)
    sun_comp.set_editor_property("atmosphere_sun_light", True)
    sun_comp.set_editor_property("volumetric_scattering_intensity", 2.2)
    sun_comp.set_light_color(unreal.LinearColor(1.0, 0.90, 0.72, 1.0))

    sky_atmo = actor_sub.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0))
    sky_atmo.set_actor_label("SkyAtmosphere_MithrilVale")
    sky_atmo.set_folder_path("Atmosphere")

    sky_light = actor_sub.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 600))
    sky_light.set_actor_label("SkyLight_LumenCapture")
    sky_light.set_folder_path("Atmosphere")
    sky_comp = sky_light.get_component_by_class(unreal.SkyLightComponent)
    sky_comp.set_editor_property("real_time_capture", True)

    clouds = actor_sub.spawn_actor_from_class(unreal.VolumetricCloud, unreal.Vector(0, 0, 0))
    clouds.set_actor_label("VolumetricClouds_MistyPeaks")
    clouds.set_folder_path("Atmosphere")

    fog = actor_sub.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 220))
    fog.set_actor_label("ExponentialHeightFog_ValeMist")
    fog.set_folder_path("Atmosphere")
    fog_comp = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
    if hasattr(fog_comp, "set_volumetric_fog"):
        fog_comp.set_volumetric_fog(True)
    if hasattr(fog_comp, "set_fog_density"):
        fog_comp.set_fog_density(0.011)

    ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0))
    ppv.set_actor_label("PPV_Aethelgard_ACES")
    ppv.set_folder_path("Atmosphere")
    ppv.set_editor_property("unbound", True)

    # 2. Valley Floor & Reflective Mirror-Mere Lake
    plane_mesh = "/Engine/BasicShapes/Plane.Plane"
    cyl_mesh = "/Engine/BasicShapes/Cylinder.Cylinder"
    cube_mesh = "/Engine/BasicShapes/Cube.Cube"
    cone_mesh = "/Engine/BasicShapes/Cone.Cone"
    sphere_mesh = "/Engine/BasicShapes/Sphere.Sphere"

    _spawn_mesh(plane_mesh, (0, 0, 0), scale=(320.0, 320.0, 1.0), material=m_grass, label="Terrain_MithrilVale_Base", folder="Terrain")
    _spawn_mesh(cyl_mesh, (-800.0, 0.0, 8.0), scale=(52.0, 44.0, 0.12), material=m_water, label="Water_MirrorMereLake", folder="Terrain")

    # 3. Wayfarer's Camp & PlayerStart facing Watchtower of Caras-Vael
    pstart = actor_sub.spawn_actor_from_class(
        unreal.PlayerStart,
        unreal.Vector(-5200.0, 0.0, 140.0),
        unreal.Rotator(0.0, 0.0, 0.0)
    )
    pstart.set_actor_label("PlayerStart_WayfarersCamp")
    pstart.set_folder_path("Landmarks/WayfarersCamp")

    _spawn_mesh(cone_mesh, (-4750.0, 340.0, 55.0), scale=(0.8, 0.8, 1.2), material=m_beacon, label="Campfire_Flame", folder="Landmarks/WayfarersCamp")
    camp_light = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(-4750.0, 340.0, 200.0))
    camp_light.set_actor_label("Light_Campfire")
    camp_light.set_folder_path("Landmarks/WayfarersCamp")
    cf_comp = camp_light.get_component_by_class(unreal.PointLightComponent)
    cf_comp.set_intensity(18000.0)
    cf_comp.set_attenuation_radius(1800.0)
    cf_comp.set_light_color(unreal.LinearColor(1.0, 0.48, 0.14, 1.0))

    # 4. Carved Elven Arched Stone Bridge (Crossing South-East River)
    _spawn_mesh(cube_mesh, (-3400.0, 1400.0, 120.0), rot=(0.0, 14.0, 0.0), scale=(4.0, 12.0, 0.6), material=m_marble, label="ElvenBridge_Deck", folder="Landmarks/Bridge")
    for side in (-1, 1):
        _spawn_mesh(cube_mesh, (-3400.0 + side * 175.0, 1400.0, 185.0), rot=(0.0, 14.0, 0.0), scale=(0.4, 12.0, 1.0), material=m_marble, label=f"ElvenBridge_Parapet_{side}", folder="Landmarks/Bridge")

    # 5. Watchtower of Caras-Vael & Signal Beacon (North Crag: X = +7200)
    _spawn_mesh(cyl_mesh, (7200.0, 0.0, 420.0), scale=(20.0, 20.0, 8.5), material=m_rock, label="CarasVael_CragPlinth", folder="Landmarks/Watchtower")
    _spawn_mesh(cyl_mesh, (7450.0, 0.0, 1850.0), scale=(8.8, 8.8, 24.0), material=m_marble, label="CarasVael_Spire", folder="Landmarks/Watchtower")
    _spawn_mesh(cyl_mesh, (7450.0, 0.0, 3100.0), scale=(10.5, 10.5, 2.5), material=m_marble, label="CarasVael_Battlements", folder="Landmarks/Watchtower")
    _spawn_mesh(cone_mesh, (6650.0, 0.0, 1120.0), scale=(2.2, 2.2, 5.2), material=m_beacon, label="CarasVael_SignalBeaconPyre", folder="Landmarks/Watchtower")

    beacon_light = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(6650.0, 0.0, 1420.0))
    beacon_light.set_actor_label("Light_SignalBeacon")
    beacon_light.set_folder_path("Landmarks/Watchtower")
    bl_comp = beacon_light.get_component_by_class(unreal.PointLightComponent)
    bl_comp.set_intensity(48000.0)
    bl_comp.set_attenuation_radius(4200.0)
    bl_comp.set_light_color(unreal.LinearColor(1.0, 0.62, 0.18, 1.0))

    # 6. Elven Barrow Ruins Colonnade (West: Y = -5200)
    for i in range(10):
        a = (i / 10.0) * math.pi * 2.0
        px = 800.0 + math.cos(a) * 950.0
        py = -5200.0 + math.sin(a) * 950.0
        h = 4.2 if (i % 3 == 0) else 8.4
        _spawn_mesh(cyl_mesh, (px, py, h * 50.0), scale=(1.1, 1.1, h), material=m_marble, label=f"ElvenColumn_{i:02d}", folder="Landmarks/ElvenBarrowRuins")

    # 7. Seven Standing Waystones with Emissive Lumen Mithril Runes (North-West)
    for i in range(7):
        a = (i / 7.0) * math.pi * 2.0
        mx = 5600.0 + math.cos(a) * 840.0
        my = -3400.0 + math.sin(a) * 840.0
        _spawn_mesh(cube_mesh, (mx, my, 290.0), rot=(0.0, math.degrees(a), 6.0), scale=(1.35, 0.72, 5.8), material=m_rock, label=f"WaystoneMonolith_{i:02d}", folder="Landmarks/WaystoneCircle")
        _spawn_mesh(cube_mesh, (mx, my, 290.0), rot=(0.0, math.degrees(a), 6.0), scale=(0.22, 0.78, 3.8), material=m_mithril, label=f"WaystoneRune_{i:02d}", folder="Landmarks/WaystoneCircle")

    _spawn_mesh(sphere_mesh, (5600.0, -3400.0, 440.0), scale=(1.5, 1.5, 2.2), material=m_mithril, label="Waystone_AetherNexus", folder="Landmarks/WaystoneCircle")

    # 8. Alpine Pine Forest Framing Mirror-Mere Lake
    for i in range(42):
        a = (i / 42.0) * math.pi * 2.0
        dist = 3600.0 + (i % 5) * 900.0
        tx = math.cos(a) * dist
        ty = math.sin(a) * dist
        if abs(ty) < 900.0 and tx < -2000.0:
            continue  # Keep clear sightline from Wayfarer's Camp to Watchtower
        s = 1.1 + (i % 3) * 0.35
        _spawn_mesh(cyl_mesh, (tx, ty, 200.0 * s), scale=(0.55 * s, 0.55 * s, 4.0 * s), material=m_bark, label=f"PineTrunk_{i:02d}", folder="Foliage")
        _spawn_mesh(cone_mesh, (tx, ty, 520.0 * s), scale=(3.4 * s, 3.4 * s, 5.6 * s), material=m_pine, label=f"PineCanopyA_{i:02d}", folder="Foliage")
        _spawn_mesh(cone_mesh, (tx, ty, 800.0 * s), scale=(2.3 * s, 2.3 * s, 4.4 * s), material=m_pine, label=f"PineCanopyB_{i:02d}", folder="Foliage")

    # 9. Misty Mountains Ring Silhouette Peaks
    for i in range(20):
        a = (i / 20.0) * math.pi * 2.0
        dist = 15200.0 + (i % 3) * 1900.0
        px = math.cos(a) * dist
        py = math.sin(a) * dist
        peak_h = 72.0 + (i % 4) * 24.0
        peak_w = 52.0 + (i % 3) * 15.0
        _spawn_mesh(cone_mesh, (px, py, peak_h * 45.0), scale=(peak_w, peak_w, peak_h), material=m_rock, label=f"MistyPeak_{i:02d}", folder="Terrain/MistyMountains")

    level_sub.save_current_level()
    unreal.log("[Aethelgard] SUCCESS: AAA Lumen level & PBR materials saved to " + level_path)


if __name__ == "__main__":
    build_level()
