// DevVault — Decoupled Event Bus & Pub/Sub System
// Eliminates tight inter-module coupling and direct window.* global method references

class EventBus {
    constructor() {
        this.listeners = new Map();
    }

    /**
     * Subscribe to an application event
     * @param {string} event - Event name (e.g. 'note:selected', 'note:saved')
     * @param {Function} callback - Event listener callback
     * @returns {Function} Unsubscribe function
     */
    on(event, callback) {
        if (!event || typeof callback !== 'function') return () => {};
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        this.listeners.get(event).add(callback);
        return () => this.off(event, callback);
    }

    /**
     * Subscribe to an event once
     */
    once(event, callback) {
        const unsubscribe = this.on(event, (data) => {
            unsubscribe();
            callback(data);
        });
        return unsubscribe;
    }

    /**
     * Unsubscribe a listener
     */
    off(event, callback) {
        const set = this.listeners.get(event);
        if (set) {
            set.delete(callback);
            if (set.size === 0) {
                this.listeners.delete(event);
            }
        }
    }

    /**
     * Emit an event to all registered listeners
     */
    emit(event, data) {
        const set = this.listeners.get(event);
        if (set) {
            set.forEach(cb => {
                try {
                    cb(data);
                } catch (err) {
                    console.error(`[EventBus] Error in listener for "${event}":`, err);
                }
            });
        }
    }

    /**
     * Clear all listeners for an event or all events
     */
    clear(event) {
        if (event) {
            this.listeners.delete(event);
        } else {
            this.listeners.clear();
        }
    }
}

export const eventBus = new EventBus();

if (typeof window !== 'undefined') {
    window.eventBus = eventBus;
}
