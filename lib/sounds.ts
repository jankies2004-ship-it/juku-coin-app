'use client'

import * as Tone from 'tone'

export async function playCoinSound() {
  await Tone.start()
  const synth = new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0, release: 0.1 },
  }).toDestination()
  synth.triggerAttackRelease('C5', '8n')
  setTimeout(() => synth.triggerAttackRelease('E5', '8n'), 150)
  setTimeout(() => synth.triggerAttackRelease('G5', '8n'), 300)
}

export async function playRareDropSound() {
  await Tone.start()
  const synth = new Tone.PolySynth(Tone.Synth).toDestination()
  synth.set({ envelope: { attack: 0.05, decay: 0.3, sustain: 0.2, release: 0.5 } })
  const now = Tone.now()
  synth.triggerAttackRelease(['C4', 'E4', 'G4'], '4n', now)
  synth.triggerAttackRelease(['C5', 'E5', 'G5'], '4n', now + 0.3)
  synth.triggerAttackRelease(['C6'], '2n', now + 0.6)
}

export async function playRainbowSound() {
  await Tone.start()
  const synth = new Tone.Synth({
    oscillator: { type: 'sine' },
    envelope: { attack: 0.1, decay: 0.2, sustain: 0.3, release: 0.5 },
  }).toDestination()
  const notes = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5']
  notes.forEach((note, i) => {
    setTimeout(() => synth.triggerAttackRelease(note, '16n'), i * 80)
  })
}

export async function playApproveSound() {
  await Tone.start()
  const synth = new Tone.Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.01, decay: 0.1, sustain: 0.1, release: 0.2 },
  }).toDestination()
  synth.triggerAttackRelease('G4', '8n')
  setTimeout(() => synth.triggerAttackRelease('C5', '4n'), 120)
}
