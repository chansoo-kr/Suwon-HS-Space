export function buildChallengeMessage(userId: string, nonce: string) {
  return `suwon-hs-space teacher verification\nuser:${userId}\nnonce:${nonce}`
}
