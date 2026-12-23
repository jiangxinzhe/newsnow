import { dedupeSimilarTitles } from "../utils/titleDedupe"
// 自定义源(2026-12-23 热点源补强):直播吧·足球频道(news.zhibo8.cc/zuqiu/)
// 与 zhibo8 首页源同款 HTML 锚点解析,仅换频道页——首页 NBA/综合占比高,足球频道纯足球且当天持续更新
interface HotItem {
  id: string
  title: string
  url: string
  mobileUrl: string
  pubDate?: string
  extra?: { info?: string; date?: string }
}

// 链接形如 //news.zhibo8.com/zuqiu/2026-12-23/6b2b42fd2fc5fnative.htm
function dateOf(path: string): string {
  const m = /\/zuqiu\/(\d{4}-\d{2}-\d{2})\//.exec(path)
  return m ? m[1] : ""
}

const soccer = defineSource(async () => {
  const html: string = await myFetch("https://news.zhibo8.cc/zuqiu/")

  const regex = /href="(\/\/news\.zhibo8\.com\/[^"]+?\.htm)"[^>]*>([^<]{8,80})<\/a>/g
  const seen = new Set<string>()
  const result: HotItem[] = []
  let match
  while (true) {
    match = regex.exec(html)
    if (!match) break
    const [, path, title] = match
    const url = `https:${path}`
    if (seen.has(url)) continue
    seen.add(url)
    const date = dateOf(path)
    result.push({
      id: path,
      title: title.trim(),
      url,
      mobileUrl: url,
      ...(date ? { pubDate: date, extra: { info: date.slice(5), date } } : {}),
    })
    if (result.length >= 30) break
  }
  return dedupeSimilarTitles(result)
})

export default defineSource({
  "zhibo8-soccer": soccer,
})
