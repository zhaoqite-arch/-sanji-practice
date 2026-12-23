#!/usr/bin/env bash
# 首次部署时由 GitHub Actions 调用（仅当仓库里还没有 questions.js）：
# 1) 从原公开网页取回 8 个原始文件并校验 SHA-256；
# 2) 应用补丁（窄屏修复、待核对标注、导入校验加固）并清理 index.html 注入脚本；
# 3) 生成 hero.js（首页插图的 base64 文本）与离线单文件；
# 4) 校验所有生成文件的 SHA-256 与本地已验证版本完全一致。
set -euo pipefail
cd "$(dirname "$0")/.."

SITE="https://sanji-practice.secretmongoose32.chatgpt.site"
# 站点公开地址：部署工作流会按“账号名 + 仓库名”注入；未注入时用预期地址。
SITE_URL="${SITE_URL:-https://zhaoqite-arch.github.io/sanji-practice/}"
case "$SITE_URL" in
  */) ;;
  *) SITE_URL="$SITE_URL/" ;;
esac
export SITE_URL
echo "站点地址：$SITE_URL"
rm -rf _orig && mkdir -p _orig
for f in index.html styles.css questions.js core.js qr.js app.js logo.svg medicine.webp; do
  echo "fetch $f"
  curl -fsSL --retry 4 --retry-delay 2 --max-time 90 -A "Mozilla/5.0 (sanji-practice-bootstrap)" -o "_orig/$f" "$SITE/$f"
done

python3 - <<'PYEOF'
import hashlib
from pathlib import Path
# 注：index.html 末尾由托管平台注入的 Cloudflare 脚本带有每次请求不同的 ray/时间戳，
# 因此这里不做原始哈希比对，而是在下一步剥离注入脚本后校验生成结果哈希。
EXPECT = {
    'styles.css': '9c850aaa6692d504304612120036f4df73c5905c92ee6b39b78f0f9b7783b64a',
    'questions.js': '768d248b767c45859748d88666ee954c3d5e76a141699477af67041d1f63607c',
    'core.js': 'bfccc9ea95acbd4b9f5d645549ce062273d047bd5c46defe2a9b27a77291f0d8',
    'qr.js': '3e44ef401642efd143963755b139d4087b4e8f9ec64da809a0266322d911d583',
    'app.js': 'f614e27b20093ef4eb92ba37070d7b469f4b194f8a63a983c66885ec2edb4986',
    'logo.svg': 'c3febac5964a3153d71fa0d5797050e3f8b24d891ba3b19fed4e1d171577b7ad',
    'medicine.webp': '3f5d27398b5d19a6e0d813725b1c42243529a641a0ac365751db2087b1ccbe91',
}
for name, want in EXPECT.items():
    got = hashlib.sha256(Path('_orig', name).read_bytes()).hexdigest()
    assert got == want, f'原始文件校验失败 {name}: {got}'
print('原始文件 SHA-256 校验通过（7/7；index.html 单独按结构校验）')
PYEOF

cp _orig/app.js _orig/core.js _orig/qr.js _orig/styles.css _orig/logo.svg .
git -c core.autocrlf=false apply --verbose \
  bootstrap/patches/app.js.patch \
  bootstrap/patches/styles.css.patch \
  bootstrap/patches/core.js.patch

python3 - <<'PYEOF'
import hashlib, re
from pathlib import Path
s = Path('_orig/index.html').read_text(encoding='utf-8')
# 去掉 Cloudflare 注入脚本（不同请求 ray/t 不同）
t = re.sub(r'<script>\(function\(\)\{function c\(\).*?</script></body>', '</body>', s, flags=re.S)
assert t != s and 'cdn-cgi' not in t and '__CF' not in t and t.count('<script') == 4, 'index.html 结构与预期不符'
old = '<script src="./qr.js"></script>\n<script src="./app.js"></script>'
new = '<script src="./qr.js"></script>\n<script src="./hero.js"></script>\n<script src="./app.js"></script>'
assert t.count(old) == 1
out = t.replace(old, new)
assert hashlib.sha256(out.encode('utf-8')).hexdigest() == 'd8d1152d74b64a25af288b92fe469c9384aeef4643280cf89af701beeb8769cd', 'index.html 生成结果校验失败'
Path('index.html').write_text(out, encoding='utf-8', newline='\n')
print('index.html 已移除注入脚本并接入 hero.js')
PYEOF

python3 - <<'PYEOF'
import json
from pathlib import Path
raw = Path('_orig/questions.js').read_text(encoding='utf-8').strip()
prefix = 'window.QUESTION_BANKS='
assert raw.startswith(prefix)
data = json.loads(raw[len(prefix):].strip().rstrip(';'))
reviews = {
    'tcm267': {
        'title': '原题待核对：答案字母与解析不一致',
        'brief': '原解析写“故选 F”，但本题只有 A–D 四个选项，并不存在选项 F；答案字母与解析表述不一致，原文已保留，请核对教材或原卷。',
        'note': '原答案标注为 B（腹泻），但原解析结尾写“故选F（腹泻更常见于脾气不升或肠道湿热等）”，而本题只有 A–D 四个选项，并不存在选项 F。原答案指向的内容（腹泻）与解析一致，仅解析中的选项字母表述有误。原题号、原答案 B 与原解析均按原样保留，未作改动；请核对教材或原卷后自行判断。',
    },
    'tcm402': {
        'title': '原题待核对：解析提到的证型不在选项中',
        'brief': '原解析提到“血热妄行”，但本题 A–D 选项中并无“血热妄行”；解析与选项不对应，答案与解析均待核对，原文已保留。',
        'note': '原答案标注为 C（气不摄血），但原解析为“血热妄行属血分证，非气血同病特有证型。”，其中“血热妄行”并不在本题 A–D 四个选项（气血两虚、气滞血瘀、气不摄血、气随血脱）中，解析与选项不对应。原题号、原答案 C 与原解析均按原样保留，未作改动；请核对教材或原卷后自行判断。',
    },
}
hit = 0
for bank in data:
    for q in data[bank]:
        if q['id'] in reviews:
            q['review'] = reviews[q['id']]
            hit += 1
assert hit == 2
Path('questions.js').write_text(prefix + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8', newline='\n')
print('questions.js 已写入 2 处 review 标注（其余字段未改）')
PYEOF

python3 - <<'PYEOF'
import base64
from pathlib import Path
raw = Path('_orig/medicine.webp').read_bytes()
Path('hero.js').write_text('window.QUIZ_MEDICINE="data:image/webp;base64,' + base64.b64encode(raw).decode('ascii') + '";\n', encoding='utf-8', newline='\n')
print('hero.js 已由 medicine.webp 生成')
PYEOF

python3 scripts/build_offline.py --url "$SITE_URL"

python3 - <<'PYEOF'
import hashlib, os
from pathlib import Path
EXPECT = {
    'index.html': 'd8d1152d74b64a25af288b92fe469c9384aeef4643280cf89af701beeb8769cd',
    'styles.css': 'cb58a5b086ed42c2cae69f4309f33812d2aad584c4ec959d90d08cd5125c51e4',
    'questions.js': '5573723114ac1b256a85569037d78fb1b8ff584440dfc0ac9afda800e0db0329',
    'core.js': 'a9e46b329c36cd6453a09e21cc319c0876f01a9310f051a65f9bea0b2013d49a',
    'qr.js': '3e44ef401642efd143963755b139d4087b4e8f9ec64da809a0266322d911d583',
    'app.js': 'cadfa29a8fa105ca6cb111a0a0626a1d24e48944aed7ffe68c2b9f3bb41f2c1c',
    'logo.svg': 'c3febac5964a3153d71fa0d5797050e3f8b24d891ba3b19fed4e1d171577b7ad',
    'hero.js': 'e6cb1275d71d0dcb833895eeeac8875873efa7ee3310bc8a965d5b71378da45d',
}
for name, want in EXPECT.items():
    got = hashlib.sha256(Path(name).read_bytes()).hexdigest()
    assert got == want, f'生成文件校验失败 {name}: {got}'
# 离线单文件内嵌了站点公开地址（随仓库名变化）：先把地址归一化为占位符再校验，保证其余内容逐字节一致。
site = os.environ['SITE_URL']
raw = Path('offline/sanji-sanyan-offline.html').read_text(encoding='utf-8')
assert raw.count(site) == 1, '离线单文件中的站点地址数量与预期不符'
got = hashlib.sha256(raw.replace(site, '__SITE_URL__').encode('utf-8')).hexdigest()
assert got == 'bf85097c4801ff72e4e8c1bfc161bb8012ad95bdcad3e56a702c352e51f701c4', f'离线单文件校验失败: {got}'
print('生成文件 SHA-256 校验通过：与本地已验证版本完全一致（9/9）')
PYEOF

rm -rf _orig
echo "bootstrap done"
