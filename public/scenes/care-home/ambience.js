/* Local CC0 ambience. Route both channels through the caller's existing master. */
(function () {
  'use strict';

  const FADE_SECONDS = 1.5;
  const POSITION_KEY = 'meilu_audio_position';
  // Capture while this script evaluates; never resolve relative to the current page.
  const SCRIPT_URL = typeof document !== 'undefined' ? document.currentScript?.src : null;
  const FILES = {
    day: 'assets/audio/day-garden.ogg',
    night: 'assets/audio/night-tension.ogg'
  };

  function browserStorage() {
    try { return typeof window !== 'undefined' ? window.localStorage : null; }
    catch { return null; }
  }

  class AmbientPlayer {
    /**
     * Does not play or change AudioContext state. Construction errors propagate.
     * Set onChange(playing, { stage, kind, reason }) before calling resume().
     * true: current play() succeeded and the crossfade has been scheduled.
     * false: playback failed, or suspend/stop/dispose silenced an active session.
     * Stale results and duplicate requests never notify. Callback errors are ignored.
     */
    constructor(context, output, options = {}) {
      if (!context || !output) throw new TypeError('AudioContext and output are required');
      const AudioClass = options.Audio || (typeof Audio !== 'undefined' ? Audio : null);
      const baseUrl = options.baseUrl === undefined ? SCRIPT_URL : options.baseUrl;
      this._storage = options.storage === undefined ? browserStorage() : options.storage;
      this._ownerId = options.ownerId;
      this._checkOwner = options.ownerId !== undefined || typeof window !== 'undefined';
      this._listeners = [];
      this._positionsReady = false;
      this.context = context;
      this.stage = 0;
      this.onChange = null;
      this._kind = 'day';
      this._enabled = false;
      this._disposed = false;
      this._version = 0;
      this._active = null;
      this._pending = null;
      this._failedKind = null;
      this._timer = null;
      this._channels = [];
      try {
        for (const [kind, file] of Object.entries(FILES)) {
          const media = new AudioClass(baseUrl ? new URL(file, baseUrl).href : file);
          const channel = { kind, media, gain: null, source: null, ramp: null, onError: null, onMetadata: null, position: null };
          this._channels.push(channel);
          media.loop = true;
          media.preload = 'none';
          media.volume = .35;
          channel.gain = context.createGain();
          channel.gain.gain.value = 0;
          channel.source = context.createMediaElementSource(media);
          channel.source.connect(channel.gain);
          channel.gain.connect(output);
          channel.onError = () => {
            if (!this._enabled || this._disposed) return;
            if (this._pending?.channel === channel || this._active === channel) {
              this._fail('media-error', channel);
            }
          };
          media.addEventListener('error', channel.onError);
          channel.onMetadata = () => this._restorePosition(channel);
          media.addEventListener('loadedmetadata', channel.onMetadata);
          media.addEventListener('durationchange', channel.onMetadata);
        }
        this.restore();
        this._positionsReady = true;
        // Save positions only. The shared core owns visibility pauses and tab ownership.
        this._listen(typeof window !== 'undefined' ? window : null, 'pagehide', () => this._savePosition());
        this._listen(typeof document !== 'undefined' ? document : null, 'visibilitychange', () => {
          if (document.hidden) this._savePosition();
        });
      } catch (error) {
        this.dispose();
        throw error;
      }
    }

    /** Read both offsets without changing playback, sound preference or tab ownership. */
    snapshot() {
      const positions = { day: 0, night: 0 };
      for (const channel of this._channels) {
        const position = channel.position ?? channel.media.currentTime;
        if (Number.isFinite(position) && position >= 0) positions[channel.kind] = position;
      }
      return positions;
    }

    /** Restore an explicit snapshot, or the saved offsets by default; never calls play(). */
    restore(positions) {
      if (this._disposed) return this.snapshot();
      if (positions === undefined) {
        try { positions = JSON.parse(this._storage?.getItem(POSITION_KEY) || 'null'); }
        catch { positions = null; }
      }
      if (positions && typeof positions === 'object' && !Array.isArray(positions)) {
        for (const channel of this._channels) {
          const position = positions[channel.kind];
          if (!Number.isFinite(position) || position < 0) continue;
          channel.position = position;
          this._restorePosition(channel);
        }
      }
      return this.snapshot();
    }

    _restorePosition(channel) {
      if (channel.position === null || this._disposed) return;
      const media = channel.media;
      if (typeof media.readyState === 'number' && media.readyState < 1) return;
      const duration = media.duration;
      if (duration === 0) return;
      const position = Number.isFinite(duration) && duration > 0 ? channel.position % duration : channel.position;
      this._ignore(() => { media.currentTime = position; channel.position = null; });
    }

    _savePosition() {
      if (this._disposed || !this._positionsReady) return;
      this._ignore(() => {
        // Check at every write: even an already-paused tab can receive pagehide later.
        if (this._checkOwner) {
          const owner = this._storage?.getItem('meilu_audio_owner');
          if (owner != null && owner !== this._ownerId) return;
        }
        this._storage?.setItem(POSITION_KEY, JSON.stringify(this.snapshot()));
      });
    }

    _listen(target, type, listener) {
      if (!target?.addEventListener) return;
      target.addEventListener(type, listener);
      this._listeners.push(() => target.removeEventListener(type, listener));
    }

    /** Set the desired stage; [2, 4, 5] use night, every other value uses day. */
    setStage(stage) {
      this.stage = stage;
      this._kind = [2, 4, 5].includes(stage) ? 'night' : 'day';
      if (!this._enabled || this._disposed) return Promise.resolve(false);
      return this._request(false);
    }

    /** Invoke directly in the user gesture: play() is called before this returns. */
    resume() {
      if (this._disposed) return Promise.resolve(false);
      this._enabled = true;
      return this._request(true);
    }

    /** Pause both media, keep their positions, invalidate pending play promises. */
    suspend() {
      this._silence('suspended', false);
    }

    /** Like suspend(), but rewind both media; resume() can start a new session. */
    stop() {
      this._silence('stopped', true);
    }

    /** Permanently release media and nodes; never close the caller's context. */
    dispose() {
      if (this._disposed) return;
      this._savePosition();
      this._silence('disposed', true);
      this._disposed = true;
      for (const remove of this._listeners) this._ignore(remove);
      this._listeners = [];
      for (const channel of this._channels) {
        this._ignore(() => channel.media.removeEventListener('error', channel.onError));
        this._ignore(() => channel.media.removeEventListener('loadedmetadata', channel.onMetadata));
        this._ignore(() => channel.media.removeEventListener('durationchange', channel.onMetadata));
        this._ignore(() => channel.media.removeAttribute('src'));
        this._ignore(() => channel.media.load());
        this._ignore(() => channel.source?.disconnect());
        this._ignore(() => channel.gain?.disconnect());
      }
    }

    _request(retry) {
      const channel = this._channels.find((item) => item.kind === this._kind);
      if (this._pending?.channel === channel) return this._pending.promise;
      if (this._active === channel && !channel.media.paused && !channel.media.error) {
        if (this._pending) {
          const cancelled = this._pending.channel;
          this._version += 1;
          this._cancelPending();
          this._clearTimer();
          this._quiet(cancelled);
        }
        return Promise.resolve(true);
      }
      if (!retry && this._failedKind === channel.kind) return Promise.resolve(false);
      const previous = this._pending;
      this._cancelPending();
      const request = { channel, version: ++this._version, promise: null, resolve: null };
      request.promise = new Promise((resolve) => { request.resolve = resolve; });
      this._pending = request;
      this._clearTimer();
      if (previous && previous.channel !== this._active) this._quiet(previous.channel);
      let playback;
      try {
        if (channel.media.error) {
          channel.position = channel.position ?? channel.media.currentTime;
          channel.media.load();
        }
        this._restorePosition(channel);
        playback = channel.media.play();
      } catch {
        this._fail('play-rejected', channel);
        return request.promise;
      }
      Promise.resolve(playback).then(() => {
        if (!this._current(request)) {
          this._retire(channel);
          request.resolve(false);
          return;
        }
        try {
          this._activate(channel);
        } catch {
          this._fail('play-rejected', channel);
          return;
        }
        this._notify(true, 'playing', channel.kind);
        request.resolve(true);
      }, () => {
        if (this._current(request)) this._fail('play-rejected', channel);
        else this._retire(channel);
        request.resolve(false);
      });
      return request.promise;
    }

    _current(request) {
      return this._enabled && !this._disposed && this._pending === request &&
        this._version === request.version && this._kind === request.channel.kind;
    }

    _activate(channel) {
      const other = this._channels.find((item) => item !== channel);
      this._ramp(channel, 1);
      this._ramp(other, 0);
      this._pending = null;
      this._active = channel;
      this._failedKind = null;
      if (!other.media.paused) {
        const version = this._version;
        this._timer = setTimeout(() => {
          this._timer = null;
          if (this._enabled && !this._disposed && this._version === version && this._active !== other) {
            this._quiet(other);
          }
        }, FADE_SECONDS * 1000);
      }
    }

    _ramp(channel, target) {
      const now = this.context.currentTime;
      const ramp = channel.ramp;
      const fraction = ramp ? Math.min(1, Math.max(0, (now - ramp.start) / FADE_SECONDS)) : 0;
      const level = ramp ? ramp.from + (ramp.to - ramp.from) * fraction : 0;
      const from = Math.min(1, Math.max(0, level));
      const gain = channel.gain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(from, now);
      gain.linearRampToValueAtTime(target, now + FADE_SECONDS);
      channel.ramp = { from, to: target, start: now };
    }

    _quiet(channel, rewind = false) {
      this._ignore(() => channel.media.pause());
      this._ignore(() => {
        const gain = channel.gain.gain;
        gain.cancelScheduledValues(this.context.currentTime);
        gain.setValueAtTime(0, this.context.currentTime);
      });
      channel.ramp = null;
      if (rewind) {
        channel.position = null;
        this._ignore(() => { channel.media.currentTime = 0; });
      }
    }

    _retire(channel) {
      // An older play() for this same element must not pause a newer request.
      if (!this._enabled || this._disposed ||
          (this._active !== channel && this._pending?.channel !== channel)) {
        this._quiet(channel);
      }
    }

    _cancelPending() {
      this._pending?.resolve(false);
      this._pending = null;
    }

    _fail(reason, channel) {
      this._version += 1;
      this._cancelPending();
      this._active = null;
      this._failedKind = channel.kind;
      this._clearTimer();
      for (const item of this._channels) this._quiet(item);
      this._savePosition();
      this._notify(false, reason, channel.kind);
    }

    _silence(reason, rewind) {
      const hadSession = this._enabled || this._active || this._pending;
      this._enabled = false;
      this._version += 1;
      this._cancelPending();
      this._active = null;
      this._failedKind = null;
      this._clearTimer();
      for (const channel of this._channels) this._quiet(channel, rewind);
      if (reason !== 'disposed') this._savePosition();
      if (hadSession) this._notify(false, reason, this._kind);
    }

    _clearTimer() {
      if (this._timer !== null) clearTimeout(this._timer);
      this._timer = null;
    }

    _notify(playing, reason, kind) {
      this._ignore(() => {
        if (typeof this.onChange === 'function') this.onChange(playing, { stage: this.stage, kind, reason });
      });
    }

    _ignore(action) {
      try { action(); } catch { /* Local audio must never break the scene. */ }
    }
  }

  if (typeof window !== 'undefined') window.MeiluAmbience = { AmbientPlayer, POSITION_KEY };
  if (typeof module === 'object' && module.exports) module.exports = { AmbientPlayer, POSITION_KEY };
})();
