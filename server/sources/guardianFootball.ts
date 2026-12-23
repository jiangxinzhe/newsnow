// 自定义源(2026-12-23 用户拍板):The Guardian Football RSS——英文深度/战术评论/专栏(实测 200 稳定,58 条)
// 与 BBC Sport Football 同款处理:保留英文原标题供选题线索,AI 选题打分时附带中文翻译(zh)
import type { NewsItem } from "@shared/types"

const guardianFootball = defineSource(async () => {
  const data = await rss2json("https://www.theguardian.com/football/rss")
  if (!data?.items.length) throw new Error("Cannot fetch guardian football rss")

  const out: NewsItem[] = []
  const seen = new Set<string>()
  for (const item of data.items) {
    const title = String(item.title || "").replace(/<[^>]+>/g, "").trim()
    const link = String(item.link || "").trim()
    if (!title || !link || seen.has(link)) continue
    seen.add(link)
    const ts = Number.isFinite(Date.parse(item.created || "")) ? Date.parse(item.created || "") : 0
    out.push({
      id: link,
      title,
      url: link,
      mobileUrl: link,
      pubDate: ts ? new Date(ts).toISOString() : undefined,
      extra: { info: "The Guardian", date: ts || undefined },
    })
    if (out.length >= 30) break
  }
  return out
})

export default defineSource({
  "guardian-football": guardianFootball,
})
