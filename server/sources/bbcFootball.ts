// 自定义源(2026-12-23 用户拍板):BBC Sport Football RSS——英文权威足球资讯(转会/主帅/英超/世界杯)
// 与 Guardian/ESPN 等直连相比实测 200 稳定(ESPN 403、L'Équipe 403、The Athletic 404);标题保留英文原文供选题线索
import type { NewsItem } from "@shared/types"
import { dedupeSimilarTitles } from "../utils/titleDedupe"

const bbcFootball = defineSource(async () => {
  const data = await rss2json("https://feeds.bbci.co.uk/sport/football/rss.xml")
  if (!data?.items.length) throw new Error("Cannot fetch bbc football rss")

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
      extra: { info: "BBC Sport", date: ts || undefined },
    })
    if (out.length >= 30) break
  }
  return dedupeSimilarTitles(out)
})

export default defineSource({
  "bbc-football": bbcFootball,
})
