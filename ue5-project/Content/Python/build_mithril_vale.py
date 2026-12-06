"""
Aethelgard: Chronicles of the Mithril Vale — Unreal Engine 5.8 Level Builder
Run inside Unreal Editor via:
  Menu: Aethelgard -> Build Mithril Vale Starter Level
  OR Output Log (Python): import build_mithril_vale; build_mithril_vale.build_level()
"""
import math
import unreal

def _spawn_static_mesh(mesh_path, loc, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0), label="Mesh", folder="MithrilVale"):
    actor = unreal.EditorLevelLibrary.spawn_actor_from_class(
        unreal.StaticMeshActor,
        unreal.Vector(*loc),
        unreal.Rotator(*rot)
    )
    mesh = unreal.EditorAssetLibrary.load_asset(mesh_path)
    if mesh:
        actor.static_mesh_component.set_static_mesh(mesh)
    actor.set_actor_scale3d(unreal.Vector(*scale))
    actor.set_actor_label(label)
    actor.set_folder_path(folder)
    return actor

def build_level():
    level_path = "/Game/Maps/L_MithrilVale"
    unreal.log("[Aethelgard] Generating AAA Lumen level: " + level_path)

    level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    level_sub.new_level(level_path)

    # 1. AAA Sky, Sun, Volumetric Clouds & Fog (Lumen GI ready)
    sun = unreal.EditorLevelLibrary.spawn_actor_from_class(
        unreal.DirectionalLight,
        unreal.Vector(0, 0, 1200),
        unreal.Rotator(-28.0, -42.0, 0.0)
    )
    sun.set_actor_label("Sun_Anor")
    sun.set_folder_path("Atmosphere")
    sun_comp = sun.get_component_by_class(unreal.DirectionalLightComponent)
    sun_comp.set_editor_property("intensity", 10.0)
    sun_comp.set_editor_property("atmosphere_sun_light", True)
    sun_comp.set_editor_property("volumetric_scattering_intensity", 1.8)
    sun_comp.set_light_color(unreal.LinearColor(1.0, 0.91, 0.76, 1.0))

    sky_atmo = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0))
    sky_atmo.set_actor_label("SkyAtmosphere_MithrilVale")
    sky_atmo.set_folder_path("Atmosphere")

    sky_light = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 500))
    sky_light.set_actor_label("SkyLight_LumenCapture")
    sky_light.set_folder_path("Atmosphere")
    sky_comp = sky_light.get_component_by_class(unreal.SkyLightComponent)
    sky_comp.set_editor_property("real_time_capture", True)

    clouds = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.VolumetricCloud, unreal.Vector(0, 0, 0))
    clouds.set_actor_label("VolumetricClouds_MistyPeaks")
    clouds.set_folder_path("Atmosphere")

    fog = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 200))
    fog.set_actor_label("ExponentialHeightFog_ValeMist")
    fog.set_folder_path("Atmosphere")
    fog_comp = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
    fog_comp.set_editor_property("volumetric_fog", True)
    fog_comp.set_editor_property("fog_density", 0.012)

    # Unbound AAA Post Process Volume
    ppv = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0))
    ppv.set_actor_label("PPV_Aethelgard_Grading")
    ppv.set_folder_path("Atmosphere")
    ppv.set_editor_property("unbound", True)

    # 2. Valley Floor & Mirror-Mere Lake Basin (UE units = cm; 100 cm = 1m)
    plane_mesh = "/Engine/BasicShapes/Plane.Plane"
    cyl_mesh = "/Engine/BasicShapes/Cylinder.Cylinder"
    cube_mesh = "/Engine/BasicShapes/Cube.Cube"
    cone_mesh = "/Engine/BasicShapes/Cone.Cone"

    _spawn_static_mesh(plane_mesh, (0, 0, 0), scale=(260.0, 260.0, 1.0), label="Terrain_MithrilVale_Base", folder="Terrain")

    # 3. Wayfarer's Camp & PlayerStart (facing North toward Watchtower of Caras-Vael)
    pstart = unreal.EditorLevelLibrary.spawn_actor_from_class(
        unreal.PlayerStart,
        unreal.Vector(-4800.0, 0.0, 120.0),
        unreal.Rotator(0.0, 0.0, 0.0)
    )
    pstart.set_actor_label("PlayerStart_WayfarersCamp")
    pstart.set_folder_path("Landmarks/WayfarersCamp")

    camp_fire_light = unreal.EditorLevelLibrary.spawn_actor_from_class(
        unreal.PointLight,
        unreal.Vector(-4400.0, 350.0, 180.0)
    )
    camp_fire_light.set_actor_label("Light_Campfire")
    camp_fire_light.set_folder_path("Landmarks/WayfarersCamp")
    cf_comp = camp_fire_light.get_component_by_class(unreal.PointLightComponent)
    cf_comp.set_intensity(14000.0)
    cf_comp.set_attenuation_radius(1600.0)
    cf_comp.set_light_color(unreal.LinearColor(1.0, 0.48, 0.14, 1.0))

    # 4. Watchtower of Caras-Vael (North Crag: X = +7200)
    _spawn_static_mesh(cyl_mesh, (7200.0, 0.0, 400.0), scale=(18.0, 18.0, 8.0), label="CarasVael_CragPlinth", folder="Landmarks/Watchtower")
    _spawn_static_mesh(cyl_mesh, (7450.0, 0.0, 1800.0), scale=(8.5, 8.5, 24.0), label="CarasVael_Spire", folder="Landmarks/Watchtower")
    _spawn_static_mesh(cyl_mesh, (7450.0, 0.0, 3050.0), scale=(10.2, 10.2, 2.5), label="CarasVael_Battlements", folder="Landmarks/Watchtower")

    beacon_light = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.PointLight, unreal.Vector(6700.0, 0.0, 1150.0))
    beacon_light.set_actor_label("Light_SignalBeacon")
    beacon_light.set_folder_path("Landmarks/Watchtower")
    bl_comp = beacon_light.get_component_by_class(unreal.PointLightComponent)
    bl_comp.set_intensity(38000.0)
    bl_comp.set_attenuation_radius(3400.0)
    bl_comp.set_light_color(unreal.LinearColor(1.0, 0.65, 0.22, 1.0))

    # 5. Elven Barrow Ruins Colonnade (West: Y = -5200)
    for i in range(10):
        a = (i / 10.0) * math.pi * 2.0
        px = 800.0 + math.cos(a) * 950.0
        py = -5200.0 + math.sin(a) * 950.0
        h = 4.2 if (i % 3 == 0) else 8.2
        _spawn_static_mesh(cyl_mesh, (px, py, h * 50.0), scale=(1.1, 1.1, h), label=f"ElvenColumn_{i:02d}", folder="Landmarks/ElvenBarrowRuins")

    # 6. Seven Standing Waystones (North-West: X = +5600, Y = -3400)
    for i in range(7):
        a = (i / 7.0) * math.pi * 2.0
        mx = 5600.0 + math.cos(a) * 820.0
        my = -3400.0 + math.sin(a) * 820.0
        _spawn_static_mesh(cube_mesh, (mx, my, 280.0), rot=(0.0, math.degrees(a), 6.0), scale=(1.3, 0.7, 5.6), label=f"WaystoneMonolith_{i:02d}", folder="Landmarks/WaystoneCircle")

    way_light = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.PointLight, unreal.Vector(5600.0, -3400.0, 420.0))
    way_light.set_actor_label("Light_WaystoneNexus")
    way_light.set_folder_path("Landmarks/WaystoneCircle")
    wl_comp = way_light.get_component_by_class(unreal.PointLightComponent)
    wl_comp.set_intensity(22000.0)
    wl_comp.set_attenuation_radius(2200.0)
    wl_comp.set_light_color(unreal.LinearColor(0.45, 0.78, 1.0, 1.0))

    # 7. Misty Mountains Horizon Ring Silhouette Peaks
    for i in range(18):
        a = (i / 18.0) * math.pi * 2.0
        dist = 14500.0 + (i % 3) * 1800.0
        px = math.cos(a) * dist
        py = math.sin(a) * dist
        peak_h = 65.0 + (i % 4) * 22.0
        peak_w = 48.0 + (i % 3) * 14.0
        _spawn_static_mesh(cone_mesh, (px, py, peak_h * 45.0), scale=(peak_w, peak_w, peak_h), label=f"MistyPeak_{i:02d}", folder="Terrain/MistyMountains")

    level_sub.save_current_level()
    unreal.log("[Aethelgard] Mithril Vale AAA starter level built and saved to " + level_path)

if __name__ == "__main__":
    build_level()
