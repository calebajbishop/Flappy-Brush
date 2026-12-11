// Short synthesizer phrases. Every note has its own fade to avoid clicks.
const phrases = {
  flap: [[0, .10, 310, 610, 'triangle', .075]],
  score: [[0, .075, 660, 660, 'square', .03], [.071, .13, 990, 990, 'triangle', .085]],
  crash: [[0, .22, 157, 47, 'sawtooth', .072], [0, .10, 103, 64, 'triangle', .12]],
  record: [[0, .12, 523, 523, 'triangle', .08], [.11, .12, 659, 659, 'triangle', .08],
    [.22, .12, 784, 784, 'triangle', .08], [.33, .22, 1046, 1046, 'triangle', .08],
    [.33, .18, 659, 659, 'square', .022]],
  start: [[0, .09, 293, 392, 'triangle', .07], [.082, .15, 523, 587, 'triangle', .09]],
  restart: [[0, .08, 392, 493, 'triangle', .07], [.075, .14, 587, 660, 'triangle', .085]],
};

export function makeSound(muted) {
  let context;
  let master;
  return {
    muted,
    unlock() {
      if (this.muted) return;
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      try {
        if (!context) {
          context = new Context();
          master = context.createGain();
          master.gain.value = .68;
          master.connect(context.destination);
        }
        if (context.state !== 'running') context.resume().catch(() => {});
      } catch {
        // Gameplay remains available when the browser cannot open audio.
      }
    },
    setMuted(next) {
      this.muted = next;
      if (master) master.gain.setTargetAtTime(next ? 0 : .68, context.currentTime, .012);
      if (!next) this.unlock();
    },
    play(name, delay = 0) {
      if (this.muted || !master) return;
      const start = context.currentTime + delay;
      for (const [offset, duration, from, to, wave, volume] of phrases[name]) {
        const time = start + offset;
        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(from, time);
        oscillator.frequency.exponentialRampToValueAtTime(to, time + duration);
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.exponentialRampToValueAtTime(volume, time + .012);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
        oscillator.connect(envelope);
        envelope.connect(master);
        oscillator.start(time);
        oscillator.stop(time + duration + .015);
        oscillator.onended = () => {
          oscillator.disconnect();
          envelope.disconnect();
        };
      }
    },
  };
}
