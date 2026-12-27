import type { Level, SlotId, SourceId, ToolId } from '../engine/types'

export interface Box { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }
export interface Pipe {
  slot: SlotId
  d: string
  /** Rough length in px, for pacing. */
  length: number
  joint: Point
  /** Where the joint sits along the pipe, 0..1. */
  jointAt: number
}
export interface Layout {
  wide: boolean
  width: number
  height: number
  sources: { id: SourceId; box: Box; pipe: Pipe }[]
  tools: { id: ToolId; box: Box; pipe: Pipe; spout?: { d: string; length: number; mouth: Point }; puddle: Point }[]
  tank: Box
}

const R = 24

/** Straight-bend-straight pipe out of a manifold at x = m, with rounded corners. */
function elbow(from: Point, m: number, to: Point): { d: string; length: number } {
  const dy = to.y - from.y
  if (Math.abs(dy) < 2) return { d: `M${from.x} ${from.y}H${to.x}`, length: Math.abs(to.x - from.x) }
  const r = Math.min(R, Math.abs(dy) / 2)
  const s = Math.sign(dy)
  return {
    d: `M${from.x} ${from.y}H${m - r}Q${m} ${from.y} ${m} ${from.y + s * r}V${to.y - s * r}Q${m} ${to.y} ${m + r} ${to.y}H${to.x}`,
    length: Math.abs(to.x - from.x) + Math.abs(dy) - r * 0.86,
  }
}

export function layout(level: Level, width: number): Layout {
  return width >= 760 ? wideLayout(level, width) : tallLayout(level, width)
}

function wideLayout(level: Level, width: number): Layout {
  const pad = 4
  const row = 88
  const rows = Math.max(level.sources.length, level.tools.length)
  const height = Math.max(rows * row + 24, 312)
  const cy = height / 2
  const boxH = 60
  const sourceW = 152
  const toolW = 168
  const spoutRoom = Math.max(150, width * 0.17)
  const toolX = width - spoutRoom - toolW
  const tankW = 188
  const tankX = Math.round(sourceW + (toolX - sourceW - tankW) * 0.47)
  const tankH = Math.min(height - 40, 230)
  const ys = (n: number) => Array.from({ length: n }, (_, i) => cy + (i - (n - 1) / 2) * row)

  const sy = ys(level.sources.length)
  const sources = level.sources.map((id, i) => {
    const from = { x: pad + sourceW, y: sy[i]! }
    const m = tankX - 44
    const { d, length } = elbow(from, m, { x: tankX + 4, y: cy })
    const joint = { x: from.x + (m - from.x) * 0.5, y: from.y }
    return { id, box: { x: pad, y: from.y - boxH / 2, w: sourceW, h: boxH }, pipe: { slot: `in:${id}` as SlotId, d, length, joint, jointAt: (joint.x - from.x) / length } }
  })
  const ty = ys(level.tools.length)
  const tools = level.tools.map((id, i) => {
    const from = { x: tankX + tankW - 4, y: cy }
    const m = from.x + 46
    const y = ty[i]!
    const { d, length } = elbow(from, m, { x: toolX, y })
    const joint = { x: m + (toolX - m) * 0.52, y }
    const puddle = { x: width - 66, y }
    const mouth = width - 104
    const spoutLength = mouth - (toolX + toolW)
    return {
      id, box: { x: toolX, y: y - boxH / 2, w: toolW, h: boxH },
      pipe: { slot: `tool:${id}` as SlotId, d, length, joint, jointAt: 1 - (toolX - joint.x) / length },
      spout: id === 'files' ? undefined : { d: `M${toolX + toolW} ${y}H${mouth}`, length: spoutLength, mouth: { x: mouth, y } },
      puddle,
    }
  })
  return { wide: true, width, height, sources, tools, tank: { x: tankX, y: cy - tankH / 2, w: tankW, h: tankH } }
}

function tallLayout(level: Level, width: number): Layout {
  const boxH = 54
  const sourceH = 58
  const n = level.sources.length
  const gap = 8
  const colW = Math.min((width - gap * (n - 1)) / n, 190)
  const pipeH = 84
  const tank = { x: 1.5, y: sourceH + pipeH, w: width - 3, h: 88 }
  const row = 70
  const trunk = 30
  const toolX = 118
  const start = (width - (colW * n + gap * (n - 1))) / 2
  const sources = level.sources.map((id, i) => {
    const x = start + i * (colW + gap)
    const cx = x + colW / 2
    return {
      id, box: { x, y: 0, w: colW, h: sourceH },
      pipe: { slot: `in:${id}` as SlotId, d: `M${cx} ${sourceH}V${tank.y + 4}`, length: pipeH, joint: { x: cx, y: sourceH + pipeH / 2 }, jointAt: 0.5 },
    }
  })
  const top = tank.y + tank.h
  const tools = level.tools.map((id, i) => {
    const y = top + 14 + row * i + row / 2
    const from = { x: trunk, y: top - 4 }
    const d = `M${from.x} ${from.y}V${y - R}Q${trunk} ${y} ${trunk + R} ${y}H${toolX}`
    const length = y - from.y + (toolX - trunk) - R * 0.43
    const joint = { x: 82, y }
    return {
      id, box: { x: toolX, y: y - boxH / 2, w: width - toolX - 1.5, h: boxH },
      pipe: { slot: `tool:${id}` as SlotId, d, length, joint, jointAt: 1 - (toolX - joint.x) / length },
      puddle: { x: toolX + (width - toolX) / 2, y },
    }
  })
  return { wide: false, width, height: top + 14 + row * level.tools.length, sources, tools, tank }
}
