import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
COURSE_PREFIX = re.compile(r"^[BВ]1\s+")
COMPETENCE = re.compile(r"^(?:ОВК|ОПК|УК|ПК)[-–]\s*\d", re.IGNORECASE)


def read_plan(path, program_code):
    with ZipFile(path) as archive:
        root = ElementTree.fromstring(archive.read("word/document.xml"))
    cover = " ".join(node.text or "" for node in list(root.iter(WORD + "t"))[:100])
    if program_code not in cover:
        raise ValueError(f"{path.name} does not match program {program_code}")
    rows = []
    for number, row in enumerate(root.iter(WORD + "tr"), 1):
        cells = [
            " ".join("".join(node.text or "" for node in paragraph.iter(WORD + "t"))
                     for paragraph in cell.iter(WORD + "p"))
            for cell in row.findall(WORD + "tc")
        ]
        cells = [" ".join(cell.split()) for cell in cells]
        if len(cells) != 2 or not cells[0] or not COMPETENCE.match(cells[1]):
            continue
        if cells[0].startswith(("Блок ", "Факультативные дисциплины")):
            continue
        rows.append({"row": number, "discipline": COURSE_PREFIX.sub("", cells[0]), "text": cells[1]})
    if not rows:
        raise ValueError(f"No discipline rows found in {path.name}")
    return rows


if __name__ == "__main__":
    print(json.dumps(read_plan(Path(sys.argv[1]), sys.argv[2]), ensure_ascii=False))
