import { useState, useRef } from 'react'
import { shareReport } from '../engine/shareReport'
import type { JourneyState } from '../engine/journey'
import type { SpeciesRecord } from '../engine/battleTypes'
import { Creature } from './Art'
import { exportReport } from './ShareScroll'
import { ScrollText } from './InkIcons'

export function ReportButtons({
  j,
  record,
  historicalBest,
}: {
  j: JourneyState
  record?: SpeciesRecord
  historicalBest?: number
}) {
  const data = shareReport(j, record, historicalBest)
  const figure = useRef<HTMLDivElement>(null)
  const [exporting, status] = useState<'busy' | 'error'>()
  const [copied, setCopied] = useState<'manual' | 'ok'>()
  async function download() {
    status('busy')
    try {
      await exportReport(data, figure.current!.querySelector('svg')!)
      status(undefined)
    } catch {
      status('error')
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(data.gene)
      setCopied('ok')
    } catch {
      // The standalone file and browsers with clipboard access disabled still allow manual copies.
      setCopied('manual')
    }
  }
  return (
    <div className="report-actions">
      <div hidden aria-hidden ref={figure}>
        <Creature ids={data.ids} broken={data.broken} tier={data.tier} spirit={data.spirit} />
      </div>
      <button className="report-png" onClick={download} disabled={exporting === 'busy'}>
        <ScrollText size={22} />
        {exporting === 'error'
          ? '导出失败 · 重试'
          : exporting === 'busy'
            ? '正在钤印…'
            : '保存古籍战报图（PNG）'}
      </button>
      <button className="copy-gene" onClick={copy}>
        {copied === 'ok' ? '基因签已复制' : '复制基因签'}
      </button>
      {copied === 'manual' && (
        <div className="manual-gene">
          <label>
            请选取下方基因签复制
            <textarea readOnly autoFocus onFocus={(e) => e.currentTarget.select()} value={data.gene} />
          </label>
          <button onClick={() => setCopied(undefined)}>收起</button>
        </div>
      )}
    </div>
  )
}
