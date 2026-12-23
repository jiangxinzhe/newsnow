// 自定义源(2026-12-23 用户拍板):The Guardian Football——英文深度/战术评论/专栏
// 主路径直连 Guardian Football RSS(全量编辑位);枢纽实测 Guardian 对机房出口会间歇返回 403,
// 故加兜底:Google News RSS(site:theguardian.com football/soccer) 仅取来源为 The Guardian 的条目。
// 与 BBC Sport Football 同款处理:保留英文原标题供选题线索,AI 选题打分时附带中文翻译(zh)。
import type { NewsItem } from "@shared/types"
import { dedupeSimilarTitles } from "../utils/titleDedupe"

// 2026-12-23 用户拍板:过滤 Guardian 栏目占位/赛程列表/比分页(Google News 兜底会带出
// "Premier League"、"League One fixtures | Football"、"Football + Premier League"、"Soccer Desk" 等非文章页)
function isGuardianNavTitle(t: string): boolean {
  const title = t.trim()
  if (/\|\s*Football\s*$/i.test(title)) return true
  if (/\bfixtures\b/i.test(title)) return true
  if (/^(?:Premier League|Champions League|Europa League|FA Cup|League One|League Two|Championship|Football|Soccer Desk|Women's Football|Football Weekly)(?:\s*\+.*)?$/i.test(title)) return true
  return false
}

function toItem(title: string, link: string, ts: number, info = "The Guardian"): NewsItem {
  return {
    id: link,
    title,
    url: link,
    mobileUrl: link,
    pubDate: ts ? new Date(ts).toISOString() : undefined,
    extra: { info, date: ts || undefined },
  }
}

const guardianFootball = defineSource(async () => {
  // 主路径:Guardian 官方 RSS
  try {
    const data = await rss2json("https://www.theguardian.com/football/rss")
    if (data?.items.length) {
      const out: NewsItem[] = []
      const seen = new Set<string>()
      for (const item of data.items) {
        const title = String(item.title || "").replace(/<[^>]+>/g, "").trim()
        const link = String(item.link || "").trim()
        if (!title || !link || seen.has(link) || isGuardianNavTitle(title)) continue
        seen.add(link)
        const ts = Number.isFinite(Date.parse(item.created || "")) ? Date.parse(item.created || "") : 0
        out.push(toItem(title, link, ts))
        if (out.length >= 30) break
      }
      if (out.length) return dedupeSimilarTitles(out)
    }
  } catch (e) {
    // 403/超时等 → 走 Google News 兜底(见下)
  }

  // 兜底:Google News RSS 的 Guardian 片段
  const q = "site:theguardian.com/football when:2d"
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`
  const g = await rss2json(url)
  if (!g?.items.length) throw new Error("Cannot fetch guardian football rss")

  const rows = g.items.map((item) => {
    const raw = String(item.title || "").trim()
    const k = raw.lastIndexOf(" - ")
    const title = k > 0 ? raw.slice(0, k).trim() : raw
    const source = k > 0 ? raw.slice(k + 3).trim() : ""
    const ts = Number.isFinite(Date.parse(item.created || "")) ? Date.parse(item.created || "") : 0
    return { title, source, link: String(item.link || "").trim(), ts }
  }).filter(r => r.title && r.link && r.source === "The Guardian" && !isGuardianNavTitle(r.title))
    .sort((a, b) => b.ts - a.ts)

  const out: NewsItem[] = []
  const seen = new Set<string>()
  for (const r of rows) {
    if (seen.has(r.link)) continue
    seen.add(r.link)
    out.push(toItem(r.title, r.link, r.ts))
    if (out.length >= 30) break
  }
  if (!out.length) throw new Error("Cannot fetch guardian football rss")
  return dedupeSimilarTitles(out)
})

export default defineSource({
  "guardian-football": guardianFootball,
})
