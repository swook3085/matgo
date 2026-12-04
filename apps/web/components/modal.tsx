'use client'

import { ReactNode, useEffect, useRef } from 'react'

interface IProps {
  title: string
  children?: ReactNode
  actions: ReactNode
}

export function Modal({ title, children, actions }: IProps) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.acts button')?.focus()
  }, [title])
  return (
    <div className="modal">
      <div className="box" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <h2>{title}</h2>
        {children}
        <div className="acts">{actions}</div>
      </div>
    </div>
  )
}
