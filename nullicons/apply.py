import json
import shutil
from pathlib import Path

here = Path(__file__).parent
root = next(p.parent for p in Path("TMessagesProj").rglob("icons.json") if "defaultMonochrome" in p.read_text())


def put(folder, source):
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*"):
        if old.stem.endswith(("background", "foreground")):
            old.unlink()
    for image in (here / source).iterdir():
        shutil.copy(image, folder / image.name)


spec = json.loads((root / "icons.json").read_text())
# safe to run again after the changes are committed to the repository
first_run = all(icon["id"] != "extera" for icon in spec["icons"])

# keep the original artwork as a separate choice
if first_run:
    shutil.copytree(root / "exteragram/default", root / "exteragram/extera", dirs_exist_ok=True)
put(root / "exteragram/default", "default")
put(root / "exteragram/beta", "beta")

if not first_run:
    raise SystemExit

icons = spec["icons"]
index = next(i for i, icon in enumerate(icons) if icon["id"] == "default")
default = icons[index]
# the default entry stays as it is, a copy of it offers the old artwork
classic = dict(default, id="extera", resource="ic_launcher_extera", component="ExteraIcon", title="Classic")
for key in ("titleRes", "descriptionRes", "round"):
    classic.pop(key, None)
icons.insert(index + 1, classic)
# without this the red color would replace our background picture
default.pop("background", None)
for icon in icons:
    if icon.get("foreground") == "@mipmap/ic_launcher_foreground":
        icon["foreground"] = "@mipmap/ic_launcher_extera_foreground"
(root / "icons.json").write_text(json.dumps(spec, indent=2))
