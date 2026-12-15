// Keep one native media element across all players. The same element can continue
// to play after the first user activation, even when the source changes.
export class Playback {
  constructor(media, onState) {
    this.media = media;
    this.onState = onState;
    this.state = 'idle';
    this.request = 0;
    this.attempts = 0;
    this.wanted = false;
    media.onplaying = () => {
      if (!media.paused && this.wanted) this.started();
    };
    media.onpause = () => {
      if (media.paused && !media.ended && !media.error && this.state === 'playing') this.pause();
    };
    media.onended = () => {
      if (!media.ended) return;
      this.pause('ended');
    };
    media.onerror = () => {
      if (media.error && this.wanted) this.failure(false);
    };
    media.oncanplay = () => {
      if (media.paused) this.resume();
    };
  }

  setState(state) {
    this.state = state;
    this.onState(state);
  }

  select(src, autoplay = true) {
    this.cancel();
    this.media.pause();
    this.media.autoplay = autoplay;
    this.media.src = src;
    this.setState('idle');
    if (autoplay) this.play();
  }

  cancel() {
    this.request++;
    clearTimeout(this.timer);
    this.wanted = false;
    this.attempts = 0;
  }

  pause(state = 'paused') {
    this.cancel();
    this.media.autoplay = false;
    this.media.pause();
    this.setState(state);
  }

  resume() {
    if (this.wanted && this.state !== 'playing' && this.state !== 'starting') this.play();
  }

  async play() {
    const request = ++this.request;
    this.wanted = true;
    clearTimeout(this.timer);
    this.setState('starting');
    // Call play synchronously, including inside input handlers. Waiting even for
    // the motion file can waste the transient activation on mobile browsers.
    try {
      if (this.media.error) {
        const at = this.media.currentTime;
        this.media.load();
        if (at > 0) this.media.currentTime = at;
      }
      await this.media.play();
      if (request === this.request && !this.media.paused) this.started();
    } catch (error) {
      if (request === this.request) this.failure(error.name === 'NotAllowedError');
    }
  }

  started() {
    if (this.state === 'playing') return;
    this.request++;
    this.attempts = 0;
    clearTimeout(this.timer);
    this.setState('playing');
  }

  failure(blocked) {
    this.request++;
    clearTimeout(this.timer);
    this.setState(blocked ? 'blocked' : 'retrying');
    // A policy denial needs a real activation. Keep the first words at 0:00.
    // Retry temporary failures automatically, with a cap on repeated denials.
    if (blocked && this.attempts >= 3) return;
    this.timer = setTimeout(() => this.resume(), Math.min(30000, 1500 * 2 ** this.attempts++));
  }
}
