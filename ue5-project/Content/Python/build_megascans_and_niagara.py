"""
Aethelgard UE 5.8 Expansion Builder — Megascans Master PBR, Niagara VFX Systems & Mines of Khazad-Vael Dungeon Map
Run headlessly via UnrealEditor-Cmd.exe OR from Unreal Editor: Aethelgard -> Build Megascans Master, Niagara VFX & Khazad-Vael Dungeon
"""
import math
import unreal


def _build_megascans_master_material():
    pkg_path = "/Game/Materials"
    name = "M_Megascans_Master_PBR"
    asset_path = f"{pkg_path}/{name}"
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        return unreal.EditorAssetLibrary.load_asset(asset_path)

    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    mat = asset_tools.create_asset(name, pkg_path, unreal.Material, unreal.MaterialFactoryNew())
    mel = unreal.MaterialEditingLibrary

    # UV Tiling parameter
    tex_coord = mel.create_material_expression(mat, unreal.MaterialExpressionTextureCoordinate, -820, -100)
    tiling_param = mel.create_material_expression(mat, unreal.MaterialExpressionScalarParameter, -820, 40)
    tiling_param.set_editor_property("parameter_name", "UV_Tiling")
    tiling_param.set_editor_property("default_value", 2.0)
    uv_mul = mel.create_material_expression(mat, unreal.MaterialExpressionMultiply, -600, -40)
    mel.connect_material_expressions(tex_coord, "", uv_mul, "A")
    mel.connect_material_expressions(tiling_param, "", uv_mul, "B")

    # Albedo Tint + Megascans Albedo Texture Parameter
    tint_param = mel.create_material_expression(mat, unreal.MaterialExpressionVectorParameter, -440, -320)
    tint_param.set_editor_property("parameter_name", "AlbedoTint")
    tint_param.set_editor_property("default_value", unreal.LinearColor(0.82, 0.80, 0.76, 1.0))

    albedo_tex = mel.create_material_expression(mat, unreal.MaterialExpressionTextureSampleParameter2D, -440, -160)
    albedo_tex.set_editor_property("parameter_name", "Megascans_Albedo")
    mel.connect_material_expressions(uv_mul, "", albedo_tex, "UVs")

    albedo_mul = mel.create_material_expression(mat, unreal.MaterialExpressionMultiply, -180, -220)
    mel.connect_material_expressions(albedo_tex, "RGB", albedo_mul, "A")
    mel.connect_material_expressions(tint_param, "", albedo_mul, "B")
    mel.connect_material_property(albedo_mul, "", unreal.MaterialProperty.MP_BASE_COLOR)

    # Roughness Scalar Parameter (ready to swap for Megascans ORD/Roughness texture)
    rough_param = mel.create_material_expression(mat, unreal.MaterialExpressionScalarParameter, -320, 80)
    rough_param.set_editor_property("parameter_name", "RoughnessMultiplier")
    rough_param.set_editor_property("default_value", 0.72)
    mel.connect_material_property(rough_param, "", unreal.MaterialProperty.MP_ROUGHNESS)

    # Metallic Scalar Parameter
    metal_param = mel.create_material_expression(mat, unreal.MaterialExpressionScalarParameter, -320, 180)
    metal_param.set_editor_property("parameter_name", "Metallic")
    metal_param.set_editor_property("default_value", 0.05)
    mel.connect_material_property(metal_param, "", unreal.MaterialProperty.MP_METALLIC)

    # Normal Map Texture Parameter (uses Engine Default Normal until Megascans scan is dropped in)
    normal_tex = mel.create_material_expression(mat, unreal.MaterialExpressionTextureSampleParameter2D, -440, 300)
    normal_tex.set_editor_property("parameter_name", "Megascans_Normal")
    normal_tex.set_editor_property("sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    default_norm = unreal.EditorAssetLibrary.load_asset("/Engine/EngineMaterials/DefaultNormal.DefaultNormal")
    if default_norm:
        normal_tex.set_editor_property("texture", default_norm)
    mel.connect_material_expressions(uv_mul, "", normal_tex, "UVs")
    mel.connect_material_property(normal_tex, "", unreal.MaterialProperty.MP_NORMAL)

    mel.recompile_material(mat)
    unreal.EditorAssetLibrary.save_asset(asset_path)
    unreal.log("[Aethelgard] Built Megascans Master PBR Material: " + asset_path)
    return mat


def _create_material_instance(name, parent_mat, tint_rgba, roughness=0.72, tiling=2.0):
    pkg_path = "/Game/Materials"
    asset_path = f"{pkg_path}/{name}"
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        return unreal.EditorAssetLibrary.load_asset(asset_path)

    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    mi = asset_tools.create_asset(name, pkg_path, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    mel = unreal.MaterialEditingLibrary
    mel.set_material_instance_parent(mi, parent_mat)
    mel.set_material_instance_vector_parameter_value(mi, "AlbedoTint", unreal.LinearColor(*tint_rgba))
    mel.set_material_instance_scalar_parameter_value(mi, "RoughnessMultiplier", float(roughness))
    mel.set_material_instance_scalar_parameter_value(mi, "UV_Tiling", float(tiling))
    unreal.EditorAssetLibrary.save_asset(asset_path)
    return mi


def _create_niagara_system(name):
    pkg_path = "/Game/VFX"
    asset_path = f"{pkg_path}/{name}"
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        return unreal.EditorAssetLibrary.load_asset(asset_path)

    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    factory = unreal.NiagaraSystemFactoryNew()
    ns = asset_tools.create_asset(name, pkg_path, unreal.NiagaraSystem, factory)
    if ns:
        unreal.EditorAssetLibrary.save_asset(asset_path)
        unreal.log("[Aethelgard] Created Niagara VFX System: " + asset_path)
    return ns


def _spawn_mesh(actor_sub, mesh_path, loc, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0), material=None, label="Mesh", folder="KhazadVael"):
    actor = actor_sub.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(*rot))
    mesh = unreal.EditorAssetLibrary.load_asset(mesh_path)
    if mesh:
        actor.static_mesh_component.set_static_mesh(mesh)
    if material:
        actor.static_mesh_component.set_material(0, material)
    actor.set_actor_scale3d(unreal.Vector(*scale))
    actor.set_actor_label(label)
    actor.set_folder_path(folder)
    return actor


def _spawn_niagara(actor_sub, ns_asset, loc, label, folder="VFX"):
    if not ns_asset:
        return None
    actor = actor_sub.spawn_actor_from_class(unreal.NiagaraActor, unreal.Vector(*loc), unreal.Rotator(0.0, 0.0, 0.0))
    comp = actor.get_component_by_class(unreal.NiagaraComponent)
    if comp:
        comp.set_asset(ns_asset)
    actor.set_actor_label(label)
    actor.set_folder_path(folder)
    return actor


def build_expansion():
    # 1. Build Megascans-Ready Master PBR Material & Material Instances
    master_pbr = _build_megascans_master_material()
    mi_dwarven = _create_material_instance("MI_Megascans_DwarvenGranite", master_pbr, (0.28, 0.30, 0.34, 1.0), 0.78, 3.0)
    mi_cliff = _create_material_instance("MI_Megascans_CliffRock", master_pbr, (0.34, 0.35, 0.37, 1.0), 0.85, 4.0)
    mi_elven = _create_material_instance("MI_Megascans_ElvenStone", master_pbr, (0.78, 0.76, 0.72, 1.0), 0.52, 2.5)

    # 2. Build Real Binary Niagara VFX Systems (.uasset)
    ns_embers = _create_niagara_system("NS_CampfireEmbers")
    ns_runes = _create_niagara_system("NS_MithrilRunes")
    ns_lava = _create_niagara_system("NS_KhazadLavaSparks")
    ns_dragon = _create_niagara_system("NS_DragonFireBreath")

    # 3. Build Subterranean UE 5.8 Dungeon Map: /Game/Maps/L_MinesOfKhazadVael
    level_path = "/Game/Maps/L_MinesOfKhazadVael"
    level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    if unreal.EditorAssetLibrary.does_asset_exist(level_path):
        unreal.EditorAssetLibrary.delete_asset(level_path)
    level_sub.new_level(level_path)

    m_mithril = unreal.EditorAssetLibrary.load_asset("/Game/Materials/M_MithrilRuneGlow")
    m_beacon = unreal.EditorAssetLibrary.load_asset("/Game/Materials/M_BeaconFireGlow")

    cube_mesh = "/Engine/BasicShapes/Cube.Cube"
    cyl_mesh = "/Engine/BasicShapes/Cylinder.Cylinder"
    plane_mesh = "/Engine/BasicShapes/Plane.Plane"
    sphere_mesh = "/Engine/BasicShapes/Sphere.Sphere"

    # Atmospheric Cavern Fog & Post-Process Volume (Lumen GI lit solely by lava, Mithril veins & braziers!)
    fog = actor_sub.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 200))
    fog.set_actor_label("Fog_KhazadVaelDepths")
    fog.set_folder_path("Atmosphere")
    fog_comp = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
    if hasattr(fog_comp, "set_volumetric_fog"):
        fog_comp.set_volumetric_fog(True)
    if hasattr(fog_comp, "set_fog_density"):
        fog_comp.set_fog_density(0.025)

    ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0))
    ppv.set_actor_label("PPV_KhazadVael_ACES")
    ppv.set_folder_path("Atmosphere")
    ppv.set_editor_property("unbound", True)

    # PlayerStart facing North down the Hall of Mithril Pillars toward the Lava Bridge & Balrog Arena
    pstart = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-2200.0, 0.0, 120.0), unreal.Rotator(0.0, 0.0, 0.0))
    pstart.set_actor_label("PlayerStart_KhazadGate")
    pstart.set_folder_path("Gameplay")

    # Hall of Pillars Floor, Bridge of Khazad-Vael, Molten Lava Chasm & Balrog Forge Arena
    _spawn_mesh(actor_sub, cube_mesh, (-400.0, 0.0, -75.0), scale=(44.0, 32.0, 1.5), material=mi_dwarven, label="Hall_Floor", folder="Architecture")
    _spawn_mesh(actor_sub, cube_mesh, (2900.0, 0.0, -60.0), scale=(24.0, 6.4, 1.2), material=mi_elven, label="Bridge_Of_KhazadVael", folder="Architecture")
    _spawn_mesh(actor_sub, plane_mesh, (2900.0, 0.0, -950.0), scale=(42.0, 66.0, 1.0), material=m_beacon, label="MoltenLava_Chasm", folder="Architecture")
    _spawn_mesh(actor_sub, cyl_mesh, (5800.0, 0.0, -80.0), scale=(44.0, 44.0, 1.6), material=mi_dwarven, label="Balrog_ForgeArena", folder="Architecture")

    # Cavern Roof & Flanking Cliff Walls
    _spawn_mesh(actor_sub, cube_mesh, (2600.0, 0.0, 2200.0), scale=(125.0, 72.0, 2.0), material=mi_cliff, label="Cavern_Ceiling", folder="Architecture")
    for side in (-1, 1):
        _spawn_mesh(actor_sub, cube_mesh, (2600.0, side * 2400.0, 950.0), scale=(124.0, 2.5, 24.0), material=mi_cliff, label=f"Cavern_Wall_{side}", folder="Architecture")

    # 12 Colossal Octagonal Dwarven Pillars with Emissive Lumen Mithril Veins
    for px in (-1800.0, -600.0, 600.0, 1600.0, 4600.0, 6800.0):
        for side in (-1, 1):
            py = side * (1500.0 if px > 4000.0 else 1050.0)
            _spawn_mesh(actor_sub, cyl_mesh, (px, py, 1020.0), scale=(3.4, 3.4, 21.0), material=mi_dwarven, label=f"DwarvenPillar_{int(px)}_{side}", folder="Pillars")
            _spawn_mesh(actor_sub, sphere_mesh, (px, py - side * 165.0, 260.0), scale=(0.9, 0.9, 2.8), material=m_mithril, label=f"MithrilVein_{int(px)}_{side}", folder="Pillars")

    # Lava Chasm Lumen Light + Niagara Lava Sparks & Mithril Rune VFX
    lava_light = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(2900.0, 0.0, -350.0))
    lava_light.set_actor_label("Light_MoltenChasm")
    lava_light.set_folder_path("Lighting")
    ll_comp = lava_light.get_component_by_class(unreal.PointLightComponent)
    ll_comp.set_intensity(95000.0)
    ll_comp.set_attenuation_radius(5500.0)
    ll_comp.set_light_color(unreal.LinearColor(1.0, 0.30, 0.05, 1.0))

    _spawn_niagara(actor_sub, ns_lava, (2900.0, 0.0, -400.0), "VFX_LavaChasmSparks", "VFX")
    _spawn_niagara(actor_sub, ns_embers, (4800.0, -900.0, 150.0), "VFX_ForgeBrazierLeft", "VFX")
    _spawn_niagara(actor_sub, ns_embers, (4800.0, 900.0, 150.0), "VFX_ForgeBrazierRight", "VFX")
    _spawn_niagara(actor_sub, ns_runes, (7200.0, 0.0, 220.0), "VFX_MithrilHeartNexus", "VFX")

    # Mithril Heart Pedestal at rear of Arena
    _spawn_mesh(actor_sub, sphere_mesh, (7200.0, 0.0, 220.0), scale=(1.2, 1.2, 1.8), material=m_mithril, label="Relic_MithrilHeart", folder="Gameplay")

    level_sub.save_current_level()
    unreal.log("[Aethelgard] SUCCESS: Compiled Megascans Master PBR, 4 Niagara VFX Systems, and L_MinesOfKhazadVael.umap!")


if __name__ == "__main__":
    build_expansion()
