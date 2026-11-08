import type { EventSnapshot } from "@/lib/snapshot-types";

export type SnapshotListener = (snapshot: EventSnapshot | null) => void;

export type HubDependencies = {
  /** Starts listening for change notifications; `onReconnect` fires when a dropped connection recovers. */
  listen: (onChange: (eventId: string) => void, onReconnect: () => void) => Promise<void>;
  build: (eventId: string) => Promise<EventSnapshot | null>;
  debounceMs: number;
  onError?: (error: unknown) => void;
};

type Topic = {
  listeners: Set<SnapshotListener>;
  timer: ReturnType<typeof setTimeout> | null;
  publishing: boolean;
  pendingWhilePublishing: boolean;
};

/**
 * Per-process fan-out of live event snapshots.
 *
 * Every write calls pg_notify; each server instance holds one LISTEN connection and,
 * after a short debounce, builds ONE snapshot and pushes it to all of its local SSE
 * subscribers. A burst of saves therefore costs one query per instance, not one per viewer.
 */
export class LiveHub {
  private readonly topics = new Map<string, Topic>();
  private listening: Promise<void> | null = null;

  constructor(private readonly deps: HubDependencies) {}

  async subscribe(eventId: string, listener: SnapshotListener): Promise<() => void> {
    await this.ensureListening();

    const topic = this.topics.get(eventId) ?? this.createTopic(eventId);
    topic.listeners.add(listener);

    try {
      listener(await this.deps.build(eventId));
    } catch (error) {
      this.deps.onError?.(error);
    }

    return () => {
      topic.listeners.delete(listener);
      if (topic.listeners.size === 0 && !topic.publishing) {
        if (topic.timer) clearTimeout(topic.timer);
        this.removeTopic(eventId, topic);
      }
    };
  }

  /** Called for every change notification. Coalesces bursts per event. */
  notify(eventId: string): void {
    const topic = this.topics.get(eventId);
    if (!topic || topic.timer) return;
    topic.timer = setTimeout(() => {
      topic.timer = null;
      void this.publish(eventId, topic);
    }, this.deps.debounceMs);
  }

  private createTopic(eventId: string): Topic {
    const topic: Topic = { listeners: new Set(), timer: null, publishing: false, pendingWhilePublishing: false };
    this.topics.set(eventId, topic);
    return topic;
  }

  private removeTopic(eventId: string, topic: Topic): void {
    if (this.topics.get(eventId) === topic) this.topics.delete(eventId);
  }

  private ensureListening(): Promise<void> {
    this.listening ??= this.deps
      .listen(
        (eventId) => this.notify(eventId),
        // Notifications sent while disconnected are lost, so refresh everything.
        () => this.topics.forEach((_, eventId) => this.notify(eventId)),
      )
      .catch((error) => {
        this.listening = null;
        throw error;
      });
    return this.listening;
  }

  private async publish(eventId: string, topic: Topic): Promise<void> {
    // One publish at a time per event keeps snapshots in order on each stream.
    if (topic.publishing) {
      topic.pendingWhilePublishing = true;
      return;
    }
    topic.publishing = true;
    try {
      const snapshot = await this.deps.build(eventId);
      for (const listener of topic.listeners) listener(snapshot);
    } catch (error) {
      this.deps.onError?.(error);
    } finally {
      topic.publishing = false;
      if (topic.pendingWhilePublishing) {
        topic.pendingWhilePublishing = false;
        this.notify(eventId);
      } else if (topic.listeners.size === 0) {
        this.removeTopic(eventId, topic);
      }
    }
  }
}
