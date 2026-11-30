const CRAWLER_PATTERN = /bot|crawl|spider|slurp|preview|headless|lighthouse/i

export function isCrawler(userAgent: string | null | undefined) {
  return !userAgent || CRAWLER_PATTERN.test(userAgent)
}
