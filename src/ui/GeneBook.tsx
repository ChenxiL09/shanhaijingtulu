import { useState } from 'react'
import { decodeGene, type Gene } from '../engine/shareCode'
import { machines, parts } from '../data'
import { Creature } from './Art'
import { releasable, release } from '../engine/ecology'
import type { Legacy } from '../engine/legacy'
import type { JourneyState } from '../engine/journey'
import type { SpeciesRecord } from '../engine/battleTypes'
import './ecology.css'

export function GeneBook({
  accept,
  unfinished,
  preferred,
}: {
  accept: (g: Gene, own?: string) => void
  unfinished: boolean
  preferred: string
}) {
  const [raw, change] = useState('')
  const [own, choose] = useState(preferred)
  const [confirm, warn] = useState(false)
  const data = decodeGene(raw)
  return (
    <div className="gene-book">
      <p>粘贴古籍战报底部的山海基因签，赴同一座山，或与卷中灵兽一战。</p>
      <textarea
        maxLength={1024}
        spellCheck={false}
        placeholder="SHJ1-…"
        aria-label="山海基因签"
        value={raw}
        onChange={(e) => {
          change(e.target.value)
          warn(false)
        }}
      />
      {data ? (
        <>
          <div className="gene-creature">
            <Creature ids={data.partIds} tier={4} />
            <div>
              <h3>{data.beastName}</h3>
              <p>{data.partIds.map((id) => parts[id].name).join(' · ')}</p>
              <p>
                {machines[data.casingId].name}　种子 {data.seed}　最高一击 {data.maxHit}
              </p>
            </div>
          </div>
          <div className="gene-actions">
            <div>
              <button
                className="j-confirm same-seed"
                onClick={() => (unfinished && !confirm ? warn(true) : accept(data))}
              >
                {confirm ? '确认替换游历进度' : '同种赴约'}
              </button>
              <p>{confirm ? '当前未完游历将被新局覆盖。' : '以签中机匣及种子开启山海游历'}</p>
            </div>
            <div>
              <button className="j-confirm challenge-gene" onClick={() => accept(data, own)}>
                以兽会友
              </button>
              <p>
                演武 · 1200 气血　
                <select aria-label="出战机匣" value={own} onChange={(e) => choose(e.target.value)}>
                  {Object.values(machines).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </p>
            </div>
          </div>
        </>
      ) : (
        <p role="status">
          {raw ? '签文有缺，请核对版本、卦签与末尾四位校验码。' : '演武单独记录胜负，保留各模式存档。'}
        </p>
      )}
    </div>
  )
}

export function Release({
  j,
  legacy,
  update,
}: {
  j: JourneyState
  legacy: Legacy
  update: (l: Legacy) => void
}) {
  const [open, show] = useState(false)
  const list = releasable(j)
  if (!list.length) return null
  function send(r: SpeciesRecord) {
    update(release(legacy, j, r, Date.now()))
    show(false)
  }
  return (
    <div className="return-wild">
      <button className="j-confirm" onClick={() => show(!open)}>
        放归大荒（录入山海生态）
      </button>
      {open && (
        <div>
          {list.map((r) => {
            const old = legacy.releasedBeasts?.some(
              (x) => x.id === j.initialSeed + '-' + r.signatureHash + '-' + r.name,
            )
            return (
              <button disabled={old} key={r.signatureHash} onClick={() => send(r)}>
                {r.name} · {old ? '已放归' : '放归'}
              </button>
            )
          })}
          <small>至多存十二尊，满时新灵替下最早放归者。</small>
        </div>
      )}
    </div>
  )
}

export function Sanctuary({ legacy, update }: { legacy: Legacy; update: (l: Legacy) => void }) {
  const list = legacy.releasedBeasts ?? []
  return (
    <div className="sanctuary">
      <p>已放归 {list.length} / 12　·　勾选的灵兽可在新游历中与你重逢，也可能化作精英拦路。</p>
      <section>
        {list.map((x) => (
          <label key={x.id} data-inspect={x.loreText}>
            <Creature ids={x.partIds} tier={3} />
            <span>
              <strong>{x.name}</strong>
              <small>
                单击 {x.maxDamage}　降伏 {x.defeatedCount} 次
              </small>
            </span>
            <input
              type="checkbox"
              checked={x.enabled}
              onChange={() =>
                update({
                  ...legacy,
                  releasedBeasts: list.map((r) => (r.id === x.id ? { ...r, enabled: !r.enabled } : r)),
                })
              }
            />
            {x.enabled ? '启用' : '封存'}
          </label>
        ))}
      </section>
    </div>
  )
}
