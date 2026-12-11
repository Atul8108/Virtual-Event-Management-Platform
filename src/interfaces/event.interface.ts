export interface iEventInput {
    title?: string;
    /** YYYY-MM-DD */
    date: string;
    /** HH:mm, 24-hour */
    time: string;
    description: string;
}

export interface iEvent extends iEventInput {
    id: string;
    organizerId: string;
    /** User ids of registered attendees. A Set makes duplicates impossible. */
    participants: Set<string>;
    createdAt: string;
    updatedAt: string;
}
