import json
import shutil
from pathlib import Path

here = Path(__file__).parent
root = next(p.parent for p in Path("TMessagesProj").rglob("icons.json") if "defaultMonochrome" in p.read_text())


# the build looks for lowercase author folders and Linux is case sensitive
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
# safe to run again after the changes are committed to the repository
first_run = all(icon["id"] not in ("classic", "extera") for icon in icons)

old_folder = root / "exteragram/classic"
new_folder = root / "exteragram/extera"
if old_folder.exists() and not new_folder.exists():
    old_folder.rename(new_folder)
# keep the original artwork as a separate choice
if first_run:
    shutil.copytree(root / "exteragram/default", new_folder, dirs_exist_ok=True)
put(root / "exteragram/default", "default")
put(root / "exteragram/beta", "beta")

if first_run:
    index = next(i for i, icon in enumerate(icons) if icon["id"] == "default")
    default = icons[index]
    # the default entry stays as it is, a copy of it offers the old artwork
    extera = dict(default, id="classic", component="ClassicIcon")
    for key in ("titleRes", "descriptionRes", "round"):
        extera.pop(key, None)
    icons.insert(index + 1, extera)
    # without this the red color would replace our background picture
    default.pop("background", None)

# also renames a "classic" entry committed by an earlier build.
# component stays ClassicIcon so users who picked it keep their launcher icon
for icon in icons:
    if icon["id"] == "default":
        icon.pop("titleRes", None)
        icon["title"] = "Null"
        icon["descriptionRes"] = "AppIconNullInfo"
    if icon["id"] in ("classic", "extera"):
        icon.update(id="extera", resource="ic_launcher_extera", title="extera")
        # the original description belongs to the original artwork, still translated
        icon["descriptionRes"] = "AppIconDefaultInfo"
        icon.pop("author", None)
    if icon.get("foreground") in ("@mipmap/ic_launcher_foreground", "@mipmap/ic_launcher_classic_foreground"):
        icon["foreground"] = "@mipmap/ic_launcher_extera_foreground"
(root / "icons.json").write_text(json.dumps(spec, indent=2))

# only in values/ and not translatable, so every language shows the same text
(Path("TMessagesProj/src/main/res/values") / "nullgram_strings.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    "<resources>\n"
    '    <string name="AppIconNullInfo" translatable="false">Nothing but Null</string>\n'
    "</resources>\n"
)
