// 同源标题近重复去重(2026-12-23 用户拍板:源内标题去重,减少同一新闻多条措辞占位)
// 规则:
//  - 英文标题:去停用词后按词集 Jaccard≥0.3 且 包含度(交/较短集)≥0.5
//  - 中文标题:剥掉 [流言板] 前缀 / _新浪新闻 后缀 / 尾部 |话题标签 后,按字符二元组 Jaccard≥0.18 且 包含度≥0.33
// 对当前体育源列表校准:能合并"夏窗六主力""巴萨防线""前英超裁判马奎尔""维拉2-0切尔西""佛山南狮更名"
// 与 Guardian 的 Sam Kerr 两条;BBC "Richarlison joins Tottenham" vs "Davidson joins Tottenham" 不会误合。
const EN_STOP = new Set(
  "a an the to of in on for and or with at by from as is are was were be been it its his her their this that after before over into out up down off than then but not no so if when while who what why how will would can could should has have had do does did says say said".split(" "),
)

function mostlyEnglish(t: string): boolean {
  let letters = 0
  let cjk = 0
  for (const ch of t) {
    if (ch >= "\u4e00" && ch <= "\u9fff") cjk++
    else if (/[a-z]/i.test(ch)) letters++
  }
  return letters > cjk * 2
}

function cnNorm(t: string): string {
  return t
    .trim()
    .replace(/^\s*\[流言板\]\s*/, "")
    .replace(/_新浪新闻$/, "")
    .replace(/(?:\|[^|]{1,12})+$/, "")
    .toLowerCase()
    // 注意:JS 的 \W 只识别 ASCII,不能用它剥标点(会连中文一起删掉)——用 Unicode 类别只去空白/标点/符号/下划线
    .replace(/[\s\p{P}\p{S}_]+/gu, "")
}

function enWords(t: string): Set<string> {
  const words = t.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/)
  return new Set(words.filter(w => w && !EN_STOP.has(w)))
}

function bigrams(s: string): Set<string> {
  const out = new Set<string>()
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2))
  return out
}

function jacCont(a: Set<string>, b: Set<string>): [number, number] {
  if (!a.size || !b.size) return [0, 0]
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return [inter / (a.size + b.size - inter), inter / Math.min(a.size, b.size)]
}

export function titleDuplicate(a: string, b: string): boolean {
  if (!a || !b) return false
  if (mostlyEnglish(a) && mostlyEnglish(b)) {
    const [j, c] = jacCont(enWords(a), enWords(b))
    return j >= 0.3 && c >= 0.5
  }
  const [j, c] = jacCont(bigrams(cnNorm(a)), bigrams(cnNorm(b)))
  return j >= 0.18 && c >= 0.33
}

export function dedupeSimilarTitles<T extends { title?: string }>(items: T[]): T[] {
  const out: T[] = []
  const kept: string[] = []
  for (const it of items) {
    const t = String(it.title || "")
    if (t && kept.some(k => titleDuplicate(k, t))) continue
    if (t) kept.push(t)
    out.push(it)
  }
  return out
}
