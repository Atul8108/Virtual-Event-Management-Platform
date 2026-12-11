import type { Request, Response } from "express";
import EventDb from "../db/memory/event.memory";
import UserDb from "../db/memory/user.memory";
import { eHttpStatusCode } from "../enums/server.enum";
import type { iEvent, iEventInput } from "../interfaces/event.interface";
import type { iPublicUser } from "../interfaces/user.interface";
import EmailService from "../services/email.service";
import { HttpError, sendSuccess, toPublicUser } from "../utils/common.util";

export default class EventController {
    public static instance: EventController = new EventController();
    private constructor() {}

    // GET /events
    public listEvents = (req: Request, res: Response): void => {
        const events = EventDb.instance.findAll().map((event) => this.toView(event, req.user!));
        sendSuccess(res, eHttpStatusCode.OK, "Events fetched.", { events });
    };

    // GET /events/registrations
    public listMyRegistrations = (req: Request, res: Response): void => {
        const events = EventDb.instance
            .findAll()
            .filter((event) => event.participants.has(req.user!.id))
            .map((event) => this.toView(event, req.user!));
        sendSuccess(res, eHttpStatusCode.OK, "Registrations fetched.", { events });
    };

    // GET /events/:id
    public getEvent = (req: Request, res: Response): void => {
        sendSuccess(res, eHttpStatusCode.OK, "Event fetched.", { event: this.toView(this.findEvent(req), req.user!) });
    };

    // POST /events
    public createEvent = (req: Request, res: Response): void => {
        const event = EventDb.instance.create(req.body as iEventInput, req.user!.id);
        sendSuccess(res, eHttpStatusCode.CREATED, "Event created.", { event: this.toView(event, req.user!) });
    };

    // PUT /events/:id
    public updateEvent = (req: Request, res: Response): void => {
        const event = EventDb.instance.update(this.findOwnEvent(req), req.body as Partial<iEventInput>);
        sendSuccess(res, eHttpStatusCode.OK, "Event updated.", { event: this.toView(event, req.user!) });
    };

    // DELETE /events/:id
    public deleteEvent = (req: Request, res: Response): void => {
        EventDb.instance.delete(this.findOwnEvent(req).id);
        sendSuccess(res, eHttpStatusCode.OK, "Event deleted.");
    };

    // POST /events/:id/register
    public register = (req: Request, res: Response): void => {
        const event = this.findEvent(req);
        const user = req.user!;
        if (event.participants.has(user.id)) {
            throw new HttpError(eHttpStatusCode.CONFLICT, "You are already registered for this event.");
        }
        event.participants.add(user.id);

        void EmailService.instance.sendEventRegistration(user, event);
        sendSuccess(res, eHttpStatusCode.CREATED, "Registered for event.", { event: this.toView(event, user) });
    };

    // DELETE /events/:id/register
    public unregister = (req: Request, res: Response): void => {
        if (!this.findEvent(req).participants.delete(req.user!.id)) {
            throw new HttpError(eHttpStatusCode.NOT_FOUND, "You are not registered for this event.");
        }
        sendSuccess(res, eHttpStatusCode.OK, "Registration cancelled.");
    };

    // GET /events/:id/participants
    public listParticipants = (req: Request, res: Response): void => {
        const participants = [...this.findOwnEvent(req).participants].map((id) => toPublicUser(UserDb.instance.findById(id)!));
        sendSuccess(res, eHttpStatusCode.OK, "Participants fetched.", { participants });
    };

    private findEvent(req: Request): iEvent {
        const event = EventDb.instance.findById(String(req.params.id));
        if (!event) {
            throw new HttpError(eHttpStatusCode.NOT_FOUND, "Event not found.");
        }
        return event;
    }

    private findOwnEvent(req: Request): iEvent {
        const event = this.findEvent(req);
        if (event.organizerId !== req.user!.id) {
            throw new HttpError(eHttpStatusCode.FORBIDDEN, "You can only manage your own events.");
        }
        return event;
    }

    /** Hides who else is attending: only the participant count and the caller's own status are exposed. */
    private toView({ participants, ...event }: iEvent, user: iPublicUser): object {
        return { ...event, participantCount: participants.size, isRegistered: participants.has(user.id) };
    }
}
