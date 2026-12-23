import type { NewsItem } from "@shared/types"
import { dedupeSimilarTitles } from "../utils/titleDedupe"

// 自定义源(2026-12-23 热点源补强):Google News RSS 关键词主题源
// 背景:现有体育源全是"榜单型"(首页热榜/联赛 tab),被动等料;这里按主题主动取料(转会窗、国足/中超),
// 聚合虎扑/懂球帝/新浪/腾讯/搜狐/新华社等多源,标题带媒体名(取 RSS title 尾部 " - 来源" 分离)。
// 质量治理:Google News 中文结果混有大量直播导航 SEO 垃圾与股票同名误伤(中超控股),故做
// 来源黑名单 + 标题关键词过滤 + 每来源限流(≤4 条,防同一家自媒体刷屏) + 规范化标题去重。
const QUERIES: Record<string, string> = {
  // 五大联赛+欧冠 的转会/签约/租借/续约(去掉直播类 SEO 噪声)
  "gnews-transfer": "(英超 OR 西甲 OR 意甲 OR 德甲 OR 法甲 OR 欧冠) (转会 OR 签约 OR 租借 OR 续约) -直播 -观看 -无插件 -免费 when:2d",
  // 国足/中超/女足(排除直播导航 + 中超控股等股票误伤)
  "gnews-china": "(国足 OR 中国男足 OR 中超联赛 OR 中国女足) -直播 -观看 -无插件 -免费 -高清 -中超控股 -股票 -股份 -中标 when:2d",
  // 英超专项(2026-12-23 用户拍板:替换懂球帝联赛子榜)
  "gnews-epl": "(英超 OR 英格兰足球超级联赛) -直播 -观看 -无插件 -免费 -高清 -新浪彩票 when:2d",
  // 欧冠专项(排除乒乓球"欧冠"与直播导航噪声)
  "gnews-ucl": "(欧冠 OR 欧洲冠军联赛) (足球 OR 英超 OR 西甲 OR 意甲 OR 德甲 OR 法甲 OR 皇马 OR 巴萨 OR 拜仁 OR 利物浦) -直播 -观看 -无插件 -免费 -高清 -樊振东 -乒乓球 -桌球 when:2d",
}

const BLOCK_SOURCES = new Set([
  "爱搞机",
  "梅花网",
  "24直播网",
  "2265安卓网",
  "9939直播",
  "直播网",
  "TradingView",
  "东方财富",
  "新浪彩票",
])

// 直播导航/SEO 垃圾与股票同名误伤
// v2.53.7:补话题帖/壁纸帖过滤(#话题、壁纸、超话、视频号、微博视频) —— Google·英超曾混入 #足球壁纸# / 微博超话帖
const BLOCK_TITLE_RE = /直播|在线观看|无插件|免费观看|高清观看|视频直播|赛事直播|直播平台|安卓网|下载|中超控股|股票|涨停|中标|营收|注册资本|COMPETITION_NAME|# HOME_|#|壁纸|超话|视频号|微博视频|^(?:[^|，。：？！\s]{1,6}\|){2,}[^|，。：？！\s]{1,6}(?:_新浪新闻)?$/

const PER_SOURCE_MAX = 4
const MAX_ITEMS = 30

function parseGoogleTitle(raw: string): { title: string; source: string } {
  const s = (raw || "").trim()
  const i = s.lastIndexOf(" - ")
  if (i <= 0) return { title: s, source: "" }
  return { title: s.slice(0, i).trim(), source: s.slice(i + 3).trim() }
}

function normalizeTitle(t: string): string {
  return t.replace(/[\s\p{P}\p{S}]/gu, "").toLowerCase()
}

function newsOf(id: string) {
  return defineSource(async () => {
    const q = QUERIES[id]
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=zh-CN&gl=CN&ceid=CN:zh-Hans`
    const data = await rss2json(url)
    if (!data?.items.length) throw new Error("Cannot fetch google news rss")

    const rows = data.items.map((item) => {
      const { title, source } = parseGoogleTitle(item.title || "")
      const ts = Number.isFinite(Date.parse(item.created || "")) ? Date.parse(item.created || "") : 0
      return { title, source, link: item.link || "", ts }
    })

    const seen = new Set<string>()
    const perSource = new Map<string, number>()
    const out: NewsItem[] = []
    // 新→旧;过滤后按来源上限挑,避免同一家自媒体刷屏
    rows.sort((a, b) => b.ts - a.ts)
    for (const r of rows) {
      if (!r.title || !r.link) continue
      if (r.source && BLOCK_SOURCES.has(r.source)) continue
      if (BLOCK_TITLE_RE.test(r.title)) continue
      if (r.title.length < 6 || /[·•]$/.test(r.title)) continue
      const key = normalizeTitle(r.title)
      if (seen.has(key)) continue
      const srcKey = r.source || "_"
      if ((perSource.get(srcKey) || 0) >= PER_SOURCE_MAX) continue
      seen.add(key)
      perSource.set(srcKey, (perSource.get(srcKey) || 0) + 1)
      out.push({
        id: r.link,
        title: r.title,
        url: r.link,
        mobileUrl: r.link,
        pubDate: r.ts ? new Date(r.ts).toISOString() : undefined,
        extra: {
          info: r.source,
          date: r.ts || undefined,
        },
      })
      if (out.length >= MAX_ITEMS) break
    }
    // 同源近重复标题去重(例:同一条"巴萨防线"两种措辞 / 维拉夏窗同文两版)
    return dedupeSimilarTitles(out)
  })
}

export default defineSource({
  "gnews-transfer": newsOf("gnews-transfer"),
  "gnews-china": newsOf("gnews-china"),
  "gnews-epl": newsOf("gnews-epl"),
  "gnews-ucl": newsOf("gnews-ucl"),
})
