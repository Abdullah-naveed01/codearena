import { motion } from 'framer-motion'

/*
  Fades and slides its content in when it scrolls into view (once).
  <Reveal delay={0.1}>...</Reveal>. Inside <MotionConfig reducedMotion="user"> the slide is skipped
  for users who prefer reduced motion (only the fade stays).
*/
export default function Reveal({ as = 'div', delay = 0, y = 24, className = '', children, ...props }) {
  const Tag = motion[as] ?? motion.div
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay, ease: 'easeOut' }}
      {...props}
    >
      {children}
    </Tag>
  )
}
