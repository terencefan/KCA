"""Build the offline atlas search vocabulary with pypinyin 0.55.0."""
import json
import re
from pathlib import Path
from pypinyin import lazy_pinyin, load_phrases_dict

root = Path(__file__).parent
ref = json.loads((root / "reference.json").read_text(encoding="utf-8"))
load_phrases_dict({k: [[s] for s in v.split()] for k, v in {
    "大和": "da he", "武藏": "wu zang", "长门": "chang men",
    "陆奥": "lu ao", "长良": "chang liang", "长鲸": "chang jing",
    "长月": "chang yue", "长波": "chang bo", "朝潮": "zhao chao",
    "朝霜": "zhao shuang", "朝日": "zhao ri", "朝云": "zhao yun",
    "朝风": "zhao feng", "夕立": "xi li"
}.items()})
names = {x.get("zh") or x["name"] for group in ("ships","gear") for x in ref[group].values()}
aliases = (root / "query.js").read_text(encoding="utf-8").split("const aliases={")[1].split("}")[0]
names.update(re.findall(r":'([^']+)'", aliases))
out = {}
for name in sorted(names):
    if not re.search(r"[一-鿿]", name):
        continue
    syllables = lazy_pinyin(name, errors=lambda text: list(text.lower()))
    out[name] = ["".join(syllables), "".join(s[0] for s in syllables if s)]
(root / "pinyin.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",",":")), encoding="utf-8")
