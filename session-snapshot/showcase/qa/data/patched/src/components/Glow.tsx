import type { MotionStyle } from 'framer-motion'
import { motion } from 'framer-motion'

type Tone = 'cobalt' | 'amber' | 'duo' | 'daylight'

/** Static radial horizon glow / studio daylight layer. Only its opacity ever animates. */
export function Glow({ tone, className = '', style }: { tone: Tone; className?: string; style?: MotionStyle }) {
  return <motion.div aria-hidden="true" className={`glow glow-${tone} ${className}`} style={style} />
}
