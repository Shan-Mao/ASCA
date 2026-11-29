/* Shared v2 saves. Listen for KEY, EPOCH_KEY or keys starting with PREFIX,
 * then call refresh(); storage-event newValue is deliberately never consumed. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.MeiluSharedState = factory(root);
}(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const roles = typeof module === 'object' && module.exports ? require('./role-state.js') : root.MeiluRoles;
  const MESSAGE_LIMIT = 60;
  const DEATH_LIMIT = 999999;
  let identities = 0;
  const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const natural = (value) => Number.isSafeInteger(value) && value >= 0;
  const union = (values) => [...new Set(values)].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const epochValid = (epoch) => object(epoch) && natural(epoch.number) &&
    typeof epoch.id === 'string' && epoch.id.length <= 160 &&
    (epoch.number === 0 ? epoch.id === '' : epoch.id.length > 0);
  const compareEpoch = (a, b) => a.number - b.number || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

  function identity() {
    let random;
    try { random = root.crypto.randomUUID(); } catch { random = Math.random().toString(36).slice(2); }
    return `${Date.now().toString(36)}-${random}-${++identities}`;
  }

  function createSharedSaveManager(BaseSaveManager) {
    if (typeof BaseSaveManager !== 'function') throw new TypeError('A BaseSaveManager class is required');
    const KEY = BaseSaveManager.KEY;
    const PREFIX = `${KEY}:shared:`;
    const EPOCH_KEY = `${KEY}:epoch`;
    const EPOCH_PREFIX = `${PREFIX}epoch:`;

    // Delegate all game-field validation (including future clue whitelists) to
    // the base class. The adapter is read-only and never touches real storage.
    function sanitize(raw) {
      return new BaseSaveManager({ getItem: () => JSON.stringify(raw) }).data;
    }

    function decode(raw) {
      if (!object(raw)) return null;
      const data = sanitize(raw);
      const shared = object(raw._shared) && raw._shared.schema === 1 && epochValid(raw._shared.epoch)
        ? raw._shared : null;
      const counts = Object.create(null);
      if (shared && object(shared.counts)) {
        for (const [id, count] of Object.entries(shared.counts)) {
          if (id.length <= 160 && natural(count)) counts[id] = Math.min(count, DEATH_LIMIT);
        }
      }
      const orders = Object.create(null);
      const messages = new Map();
      for (const message of Array.isArray(raw.messages) ? raw.messages : []) {
        if (!object(message) || typeof message.id !== 'string' || !message.id || message.id.length > 200 ||
            typeof message.text !== 'string' || !message.text.trim() || !natural(message.at)) continue;
        const clean = { id: message.id, text: message.text.slice(0, 4000), visitor: message.visitor === true, at: message.at };
        const previous = messages.get(clean.id);
        if (!previous || JSON.stringify(clean) < JSON.stringify(previous)) messages.set(clean.id, clean);
        const order = shared && object(shared.orders) ? shared.orders[clean.id] : null;
        orders[clean.id] = natural(order) ? order : message.at;
      }
      data.messages = [...messages.values()];
      return {
        data, epoch: shared ? { ...shared.epoch } : { number: 0, id: '' },
        base: shared && natural(shared.base) ? Math.min(shared.base, DEATH_LIMIT) : data.deaths,
        counts, orders, shared: Boolean(shared)
      };
    }

    function encode(record) {
      return JSON.stringify({ ...record.data, _shared: {
        schema: 1, epoch: record.epoch, base: record.base, counts: record.counts, orders: record.orders
      } });
    }

    return class SharedSaveManager extends BaseSaveManager {
      // KEY and freshRun remain inherited from the supplied base class.
      static PREFIX = PREFIX;
      static EPOCH_KEY = EPOCH_KEY;

      constructor(storage = null) {
        super(storage);
        this._writer = identity();
        this._snapshotKey = `${PREFIX}tab:${this._writer}`;
        this._sequence = 0;
        let restored = null;
        try { restored = decode(parse(storage?.getItem(KEY))); } catch { /* Use the sanitized base fallback. */ }
        this._record = restored || decode(this.data);
        this.data = this._record.data;
        this._seenDeaths = this.data.deaths;
        this.refresh();
      }

      _read() {
        const records = [];
        const epochs = [];
        let readable = Boolean(this.storage);
        if (!this.storage) return { records, epochs, readable: false };
        const read = (key) => {
          try { return parse(this.storage.getItem(key)); }
          catch { readable = false; return null; }
        };
        const legacy = decode(read(KEY));
        if (legacy) records.push(legacy);
        const epoch = read(EPOCH_KEY);
        if (epochValid(epoch)) epochs.push(epoch);
        try {
          const length = this.storage.length;
          if (!natural(length) || typeof this.storage.key !== 'function') readable = false;
          else {
            // Copy the key names first: another tab may append keys during a scan.
            // Its next storage event (or the post-write scan) completes the join.
            const keys = new Set();
            for (let index = 0; index < length; index += 1) {
              const key = this.storage.key(index);
              if (typeof key === 'string' && key.startsWith(PREFIX)) keys.add(key);
            }
            for (const key of keys) {
              const raw = read(key);
              if (key.startsWith(EPOCH_PREFIX)) {
                if (epochValid(raw)) epochs.push(raw);
              } else {
                const record = decode(raw);
                if (record && record.shared) records.push(record);
              }
            }
          }
        } catch { readable = false; }
        return { records, epochs, readable };
      }

      _sync() {
        const before = JSON.stringify(this.data);
        const previousEpoch = this._record.epoch;
        const local = decode({ ...this.data, _shared: {
          schema: 1, epoch: previousEpoch, base: this._record.base,
          counts: this._record.counts, orders: this._record.orders
        } });
        // A G-counter component belongs to exactly one writer. Join components
        // by max, then sum; joining whole death totals would lose concurrent deaths.
        const delta = Math.max(0, local.data.deaths - this._seenDeaths);
        if (delta) local.counts[this._writer] = Math.min(DEATH_LIMIT, (local.counts[this._writer] || 0) + delta);
        const scan = this._read();
        const records = [local, ...scan.records];
        let epoch = previousEpoch;
        let resetAt = { number: 0, id: '' };
        for (const candidate of [...scan.epochs, ...records.map((record) => record.epoch)]) {
          if (compareEpoch(candidate, epoch) > 0) epoch = candidate;
          if (epochValid(candidate.resetAt) && compareEpoch(candidate.resetAt, candidate) <= 0 && compareEpoch(candidate.resetAt, resetAt) > 0) resetAt = candidate.resetAt;
        }
        epoch = { ...epoch };
        if (resetAt.number > 0) epoch.resetAt = { number: resetAt.number, id: resetAt.id };
        const retained = records.filter((record) => compareEpoch(record.epoch, resetAt) >= 0);
        const active = records.filter((record) => compareEpoch(record.epoch, epoch) === 0);
        const data = sanitize(null);
        const counts = Object.create(null);
        let base = 0;
        for (const record of retained) {
          base = Math.max(base, record.base);
          for (const [id, count] of Object.entries(record.counts)) counts[id] = Math.max(counts[id] || 0, count);
        }
        data.deaths = Object.values(counts).reduce((total, count) => Math.min(DEATH_LIMIT, total + count), base);
        data.endings = union(retained.flatMap((record) => record.data.endings));
        data.clues = union(active.flatMap((record) => record.data.clues));
        data.booked = active.some((record) => record.data.booked);
        for (const key of Object.keys(data.run)) {
          const values = active.map((record) => record.data.run[key]);
          if (key === 'ending') data.run[key] = values.includes('H') ? 'H' : union(values.filter(Boolean))[0] || null;
          else if (Array.isArray(data.run[key])) data.run[key] = union(values.flat());
          else if (typeof data.run[key] === 'boolean') data.run[key] = values.some(Boolean);
          else if (typeof data.run[key] === 'number') data.run[key] = Math.max(data.run[key], ...values);
        }
        // A single total ordering also resolves genuinely concurrent endings:
        // A < B < C. Null/older checkpoints cannot erase a chosen ending.
        if (roles && data.patientRun) {
          Object.assign(data, roles.joinPerspectives(active.map((record) => record.data), data.clues));
        }
        const messages = new Map();
        const allOrders = Object.create(null);
        for (const record of active) {
          for (const message of record.data.messages) {
            const previous = messages.get(message.id);
            if (!previous || JSON.stringify(message) < JSON.stringify(previous)) messages.set(message.id, message);
            allOrders[message.id] = Math.max(allOrders[message.id] || 0, record.orders[message.id] || 0);
          }
        }
        data.messages = [...messages.values()].sort((a, b) =>
          allOrders[a.id] - allOrders[b.id] || a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
        ).slice(-MESSAGE_LIMIT);
        const orders = Object.create(null);
        for (const message of data.messages) orders[message.id] = allOrders[message.id];
        const reset = compareEpoch(epoch, previousEpoch) > 0;
        // Callers may retain run/array references while addMessage or collect
        // synchronously joins storage. Keep those references live within a visit;
        // a reset deliberately detaches them so old callbacks cannot revive it.
        if (!reset) {
          for (const [key, value] of Object.entries(data.run)) {
            if (Array.isArray(value) && Array.isArray(this.data.run[key])) this.data.run[key].splice(0, this.data.run[key].length, ...value);
            else this.data.run[key] = value;
          }
          for (const [key, value] of Object.entries(data)) {
            if (key === 'run') continue;
            if (key === 'patientRun' && this.data.patientRun) { Object.assign(this.data.patientRun, value); continue; }
            if (Array.isArray(value) && Array.isArray(this.data[key])) this.data[key].splice(0, this.data[key].length, ...value);
            else this.data[key] = value;
          }
        } else this.data = data;
        this._record = { data: this.data, epoch: { ...epoch }, base, counts, orders };
        this._seenDeaths = data.deaths;
        this.available = scan.readable;
        return { changed: before !== JSON.stringify(this.data), reset };
      }

      get visitId() {
        return `${this._record.epoch.number}:${this._record.epoch.id}`;
      }

      // No writes, including during migration. Do not merge an event's newValue:
      // delayed events may refer to an obsolete epoch or an overwritten mirror.
      refresh() { return this._sync(); }

      persist() {
        this._sync();
        if (!this.available) return false;
        try {
          if (this._record.epoch.number > 0) {
            const epoch = this._record.epoch;
            // Immutable reset markers are authoritative; EPOCH_KEY is only a
            // listener-friendly hint and cannot roll back a concurrent reset.
            this.storage.setItem(`${EPOCH_PREFIX}${epoch.number}:${epoch.id}`, JSON.stringify(epoch));
            this.storage.setItem(EPOCH_KEY, JSON.stringify(epoch));
          }
          const snapshot = encode(this._record);
          this.storage.setItem(this._snapshotKey, snapshot);
          this._sync();
          if (!this.available) return false;
          const joined = encode(this._record);
          if (joined !== snapshot) this.storage.setItem(this._snapshotKey, joined);
          // Keep legacy v2 readers working. This is a convenience mirror, never
          // the sole source of truth for a shared run.
          this.storage.setItem(KEY, joined);
          this._sync();
          return this.available;
        } catch {
          // A quota error can follow a successful snapshot write. Read it back
          // and retain all local progress before reporting memory-only mode.
          this._sync();
          this.available = false;
          return false;
        }
      }

      collect(id, role = null) { this.refresh(); return super.collect(id, role); }
      die() { this.refresh(); return super.die(); }
      book() { this.refresh(); return super.book(); }
      unlock(id) { this.refresh(); return super.unlock(id); }

      addMessage(text, visitor = false) {
        if (typeof text !== 'string' || !text.trim()) return false;
        this.refresh();
        const at = Math.min(Number.MAX_SAFE_INTEGER, Math.max(Date.now(), ...this.data.messages.map((message) => message.at + 1)));
        const message = { id: `${this._writer}:${++this._sequence}`, text: text.slice(0, 4000), visitor: visitor === true, at };
        const order = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, ...Object.values(this._record.orders)) + 1);
        this._record.orders[message.id] = order;
        this.data.messages.push(message);
        this.persist();
        return { ...message };
      }

      newVisit(clearAll = false) {
        this.refresh();
        const resetAt = this._record.epoch.resetAt;
        this._record.epoch = { number: this._record.epoch.number + 1, id: identity() };
        if (clearAll) {
          this._record.epoch.resetAt = { ...this._record.epoch };
          this._record.base = 0; this._record.counts = Object.create(null); this._seenDeaths = 0;
          this.data.deaths = 0; this.data.endings = [];
        } else if (resetAt) this._record.epoch.resetAt = { ...resetAt };
        this._record.orders = Object.create(null);
        this.data.run = sanitize(null).run;
        this.data.clues = [];
        this.data.booked = false;
        this.data.messages = [];
        if (roles && this.data.patientRun) {
          this.data.enrolled = false;
          this.data.roleChoice = roles.sanitizeRoleChoice(null);
          this.data.patientRun = roles.freshPatientRun();
          this.data.clueSources = {};
        }
        return this.persist();
      }
    };
  }

  return { createSharedSaveManager };
}));
