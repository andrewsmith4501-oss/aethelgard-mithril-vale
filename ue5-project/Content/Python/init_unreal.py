"""
Aethelgard UE 5.8 Editor Startup Hook
Auto-registers an 'Aethelgard' menu in the Unreal Editor toolbar so you can
generate the Lumen-lit Mithril Vale starter level with one click.
"""
import unreal

def register_aethelgard_menu():
    menus = unreal.ToolMenus.get()
    main_menu = menus.find_menu("LevelEditor.MainMenu")
    if not main_menu:
        return

    aethelgard_menu = main_menu.add_sub_menu(
        owner="AethelgardTools",
        section_name="Tools",
        name="Aethelgard",
        label="Aethelgard",
        tool_tip="Aethelgard: Chronicles of the Mithril Vale AAA Tools"
    )

    entry = unreal.ToolMenuEntry(
        name="BuildMithrilVale",
        type=unreal.MultiBlockType.MENU_ENTRY
    )
    entry.set_label("Build Mithril Vale Starter Level (Lumen + Sky)")
    entry.set_tool_tip("Generates /Game/Maps/L_MithrilVale with Lumen lighting, volumetric clouds, Elven ruins, Waystone Circle, and Watchtower of Caras-Vael.")
    entry.set_string_command(
        type=unreal.ToolMenuStringCommandType.PYTHON,
        custom_type="",
        string="import build_mithril_vale; build_mithril_vale.build_level()"
    )
    aethelgard_menu.add_menu_entry("Scripts", entry)

    entry2 = unreal.ToolMenuEntry(
        name="BuildKhazadAndNiagara",
        type=unreal.MultiBlockType.MENU_ENTRY
    )
    entry2.set_label("Build Megascans PBR, Niagara VFX & Mines of Khazad-Vael")
    entry2.set_tool_tip("Generates M_Megascans_Master_PBR, Niagara VFX systems, and /Game/Maps/L_MinesOfKhazadVael.")
    entry2.set_string_command(
        type=unreal.ToolMenuStringCommandType.PYTHON,
        custom_type="",
        string="import build_megascans_and_niagara; build_megascans_and_niagara.build_expansion()"
    )
    aethelgard_menu.add_menu_entry("Scripts", entry2)
    menus.refresh_all_widgets()
    unreal.log("[Aethelgard] Registered toolbar menu: Aethelgard -> Build Mithril Vale Starter Level")

try:
    register_aethelgard_menu()
except Exception as exc:
    unreal.log_warning(f"[Aethelgard] Startup menu registration skipped: {exc}")
