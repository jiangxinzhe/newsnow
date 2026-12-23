import { dedupeSimilarTitles } from "../utils/titleDedupe"
// 自定义源(路线2 2026-09-26 上线;2026-12-23 治理换页):
// 旧抓取目标 bbs.hupu.com/soccer 足球区已基本停更(最新帖 12-05,列表被"记忆"系列/0 回复个人连载占满),
// 改抓 soccer.hupu.com 足球新闻频道——编辑/流言板资讯(阿斯/图片报/克洛普等),时效与信息密度都高;
// 只取 news-middle-bold / news-middle-normal / news-nested-wrap-title 三类编辑位,不抓下方论坛帖。
interface HotItem {
  id: string
  title: string
  url: string
  mobileUrl: string
}

const soccer = defineSource(async () => {
  const html: string = await myFetch("https://soccer.hupu.com/")

  const result: HotItem[] = []
  const seen = new Set<string>()
  const push = (path: string, rawTitle: string) => {
    const title = (rawTitle || "").replace(/<[^>]+>/g, "").trim()
    if (!path || !title) return
    const url = path.startsWith("http") ? path : `https://bbs.hupu.com${path}`
    if (seen.has(url)) return
    seen.add(url)
    result.push({
      id: url,
      title,
      url,
      mobileUrl: url,
    })
  }

  const regex = /<a[^>]+href="((?:https:\/\/bbs\.hupu\.com)?\/\d+\.html)"[^>]*class="(?:news-middle-bold[^"]*|news-middle-normal|news-nested-wrap-title)"[^>]*>([^<]+)<\/a>/g
  let match
  while (true) {
    match = regex.exec(html)
    if (!match) break
    push(match[1], match[2])
  }

  // 图片位新闻:标题在同级 span.news-nested-wrap-title 里,链接在包层 a.news-nested-wrap 上
  const nestedRegex = /<a[^>]+href="((?:https:\/\/bbs\.hupu\.com)?\/\d+\.html)"[^>]*class="news-nested-wrap"[^>]*>[\s\S]*?<span class="news-nested-wrap-title">([^<]+)<\/span>/g
  while (true) {
    match = nestedRegex.exec(html)
    if (!match) break
    push(match[1], match[2])
  }

  return dedupeSimilarTitles(result)
})

export default defineSource({
  "hupu-soccer": soccer,
})
