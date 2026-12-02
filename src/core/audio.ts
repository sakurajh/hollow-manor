/**
 * Procedural ambience.
 *
 * A low drone, filtered wind and the occasional creak, all synthesised with the
 * Web Audio API. Nothing is streamed or bundled; the soundscape is a dozen
 * nodes and a timer. It stays off until the visitor asks for it.
 */

export class Ambience {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private creakTimer: number | null = null;
  private playing = false;

  get isPlaying(): boolean {
    return this.playing;
  }

  async toggle(): Promise<boolean> {
    if (this.playing) {
      this.stop();
      return false;
    }
    await this.start();
    return this.playing;
  }

  private async start(): Promise<void> {
    const Ctor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    if (!this.context) {
      this.context = new Ctor();
      this.build();
    }
    await this.context.resume();

    const now = this.context.currentTime;
    this.master?.gain.cancelScheduledValues(now);
    this.master?.gain.setValueAtTime(this.master.gain.value, now);
    this.master?.gain.linearRampToValueAtTime(0.16, now + 2.4);
    this.playing = true;
    this.scheduleCreak();
  }

  private stop(): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
    this.playing = false;
    if (this.creakTimer !== null) {
      window.clearTimeout(this.creakTimer);
      this.creakTimer = null;
    }
  }

  private build(): void {
    const context = this.context;
    if (!context) return;

    const master = context.createGain();
    master.gain.value = 0.0001;
    master.connect(context.destination);
    this.master = master;

    // Drone: two close sines beating against each other.
    const droneGain = context.createGain();
    droneGain.gain.value = 0.5;
    const droneFilter = context.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 220;
    droneGain.connect(droneFilter).connect(master);

    const droneA = context.createOscillator();
    droneA.type = 'sine';
    droneA.frequency.value = 54.5;
    droneA.connect(droneGain);
    droneA.start();

    const droneB = context.createOscillator();
    droneB.type = 'sine';
    droneB.frequency.value = 55.9;
    const droneBGain = context.createGain();
    droneBGain.gain.value = 0.65;
    droneB.connect(droneBGain).connect(droneGain);
    droneB.start();

    const drift = context.createOscillator();
    drift.type = 'sine';
    drift.frequency.value = 0.07;
    const driftGain = context.createGain();
    driftGain.gain.value = 1.6;
    drift.connect(driftGain).connect(droneB.frequency);
    drift.start();

    // Wind: looping noise through a wandering band-pass.
    const noiseBuffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < channel.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      channel[i] = last * 3.2;
    }
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const windFilter = context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 480;
    windFilter.Q.value = 0.8;

    const windGain = context.createGain();
    windGain.gain.value = 0.16;

    noise.connect(windFilter).connect(windGain).connect(master);
    noise.start();

    const windLfo = context.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.045;
    const windLfoGain = context.createGain();
    windLfoGain.gain.value = 220;
    windLfo.connect(windLfoGain).connect(windFilter.frequency);
    windLfo.start();
  }

  private scheduleCreak(): void {
    if (!this.playing || !this.context) return;
    const delay = 5200 + Math.random() * 9000;
    this.creakTimer = window.setTimeout(() => {
      this.creak();
      this.scheduleCreak();
    }, delay);
  }

  private creak(): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master) return;

    const now = context.currentTime;
    const duration = 1.1 + Math.random() * 1.4;
    const osc = context.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(58 + Math.random() * 30, now + duration);

    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + duration);
    filter.Q.value = 4;

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.04, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter).connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.1);
  }
}
