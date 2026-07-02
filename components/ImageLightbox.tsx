'use client'

import { AnimatePresence, motion } from 'framer-motion'

interface ImageLightboxProps {
  src: string | null
  onClose: () => void
}

export default function ImageLightbox({ src, onClose }: ImageLightboxProps) {
  return (
    <AnimatePresence>
      {src && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 text-3xl leading-none w-10 h-10 flex items-center justify-center"
            aria-label="閉じる"
          >
            ×
          </button>
          <motion.img
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            src={src}
            alt="拡大画像"
            onClick={e => e.stopPropagation()}
            className="max-w-full max-h-full object-contain rounded-lg"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
