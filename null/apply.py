import json
import shutil
from pathlib import Path

here = Path(__file__).parent
root = next(p.parent for p in Path("TMessagesProj").rglob("icons.json") if "defaultMonochrome" in p.read_text())


for folder in list(root.iterdir()):
    if folder.is_dir() and folder.name != folder.name.lower():
        folder.rename(root / folder.name.lower())


def put(folder, source):
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*"):
        if old.stem.endswith(("background", "foreground")):
            old.unlink()
    for image in (here / source).iterdir():
        shutil.copy(image, folder / image.name)


spec = json.loads((root / "icons.json").read_text())
icons = spec["icons"]

first_run = all(icon["id"] != "extera" for icon in icons)

new_folder = root / "exteragram/extera"

if first_run:
    shutil.copytree(root / "exteragram/default", new_folder, dirs_exist_ok=True)
put(root / "exteragram/default", "default")
put(root / "exteragram/beta", "beta")

if first_run:
    index = next(i for i, icon in enumerate(icons) if icon["id"] == "default")
    default = icons[index]

    extera = dict(default, id="extera", component="ClassicIcon")
    for key in ("titleRes", "descriptionRes", "round"):
        extera.pop(key, None)
    icons.insert(index + 1, extera)

    default.pop("background", None)

for icon in icons:
    if icon["id"] == "default":
        icon.pop("title", None)
        icon["titleRes"] = "AppIconDefault"
        icon.pop("description", None)
        icon["descriptionRes"] = "AppIconNullInfo"
    if icon["id"] == "extera":
        icon.update(id="extera", resource="ic_launcher_extera", title="extera")

        icon["descriptionRes"] = "AppIconDefaultInfo"
        icon.pop("author", None)
    if icon.get("foreground") == "@mipmap/ic_launcher_foreground":
        icon["foreground"] = "@mipmap/ic_launcher_extera_foreground"
(root / "icons.json").write_text(json.dumps(spec, indent=2))

values = Path("TMessagesProj/src/main/res/values")
(values / "nullgram_strings.xml").unlink(missing_ok=True)
extera_xml = values / "extera.xml"
text = extera_xml.read_text(encoding="utf-8")
if 'name="AppIconNullInfo"' not in text:
    line = '    <string name="AppIconNullInfo" translatable="false">Nothing but Null</string>\n'
    text = text.replace("</resources>", line + "</resources>")
    extera_xml.write_text(text, encoding="utf-8")

shutil.copy(here / "settings/ic_foreground.png", Path("TMessagesProj/src/main/res/drawable/ic_foreground.png"))


def patch(path, old, new):
    code = path.read_text(encoding="utf-8")
    if new in code:
        return
    if code.count(old) != 1:
        raise SystemExit(f"apply.py: expected exactly one match in {path}: {old!r}")
    path.write_text(code.replace(old, new), encoding="utf-8")


settings = Path("TMessagesProj/src/main/java/org/telegram/ui/SettingsActivity.java")
patch(settings, "iconView.setImageResource(icon);\n",
      "iconView.setImageResource(icon);\n            iconView.setTag(icon);\n")
patch(settings, "iconView.setColorFilter(shouldApplyMonet ? monetColor : Color.WHITE, PorterDuff.Mode.SRC_IN);\n",
      "if (Integer.valueOf(R.drawable.ic_foreground).equals(iconView.getTag())) iconView.clearColorFilter();\n                else iconView.setColorFilter(shouldApplyMonet ? monetColor : Color.WHITE, PorterDuff.Mode.SRC_IN);\n")

for image in (here / "intro").glob("drawable-*/intro_etg_arrow.png"):
    shutil.copy(image, Path("TMessagesProj/src/main/res") / image.parent.name / image.name)

BLACK = "0xFF0A0A0A"
ui = Path("TMessagesProj/src/main/java/org/telegram/ui")
header = Path("TMessagesProj/src/main/java/com/exteragram/messenger/preferences/components/HeaderSettingsCell.java")


def recolor(path, old, new, times):
    code = path.read_text(encoding="utf-8")
    found = code.count(old)
    if found == 0 and new in code:
        return
    if found != times:
        raise SystemExit(f"apply.py: expected {times} matches in {path}, found {found}: {old!r}")
    path.write_text(code.replace(old, new), encoding="utf-8")


app_red = "ContextCompat.getColor(ApplicationLoader.applicationContext, R.color.ic_background)"
recolor(settings, "of(-1, 0xFFE83030, 0xFFE83030,", f"of(-1, {BLACK}, {BLACK},", 1)
recolor(header, "ContextCompat.getColor(context, R.color.ic_background)", BLACK, 1)
recolor(ui / "Cells/SessionCell.java", app_red, BLACK, 2)
recolor(ui / "SessionBottomSheet.java", app_red, BLACK, 1)
recolor(ui / "IntroActivity.java", app_red, BLACK, 1)
