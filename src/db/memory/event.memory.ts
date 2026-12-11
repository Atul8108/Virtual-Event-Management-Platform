import { randomUUID } from "node:crypto";
import type { iEvent, iEventInput } from "../../interfaces/event.interface";

export default class EventDb {
    public static instance: EventDb = new EventDb();
    private readonly events = new Map<string, iEvent>();
    private constructor() {}

    public create(input: iEventInput, organizerId: string): iEvent {
        const now = new Date().toISOString();
        const event: iEvent = { ...input, id: randomUUID(), organizerId, participants: new Set(), createdAt: now, updatedAt: now };
        this.events.set(event.id, event);
        return event;
    }

    public findAll(): iEvent[] {
        return [...this.events.values()];
    }

    public findById(id: string): iEvent | undefined {
        return this.events.get(id);
    }

    public update(event: iEvent, changes: Partial<iEventInput>): iEvent {
        return Object.assign(event, changes, { updatedAt: new Date().toISOString() });
    }

    public delete(id: string): void {
        this.events.delete(id);
    }
}
