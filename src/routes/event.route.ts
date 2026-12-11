import { Router } from "express";
import EventController from "../controllers/event.controller";
import { eUserRole } from "../enums/user.enum";
import { validateBody } from "../middlewares/validate.middleware";
import AuthSecurity from "../security/auth.security";
import { createEventSchema, updateEventSchema } from "../validators/event.validator";

export default class EventRoute {
    public static instance: EventRoute = new EventRoute();
    public router = Router();

    private constructor() {
        this.initializeRoutes();
    }

    private initializeRoutes(): void {
        const organizer = AuthSecurity.instance.requireRole(eUserRole.ORGANIZER);
        const attendee = AuthSecurity.instance.requireRole(eUserRole.ATTENDEE);
        const controller = EventController.instance;

        this.router.use(AuthSecurity.instance.validateToken);

        this.router.get("/", controller.listEvents);
        this.router.get("/registrations", attendee, controller.listMyRegistrations); // must precede "/:id"
        this.router.get("/:id", controller.getEvent);

        this.router.post("/", organizer, validateBody(createEventSchema), controller.createEvent);
        this.router.put("/:id", organizer, validateBody(updateEventSchema), controller.updateEvent);
        this.router.delete("/:id", organizer, controller.deleteEvent);
        this.router.get("/:id/participants", organizer, controller.listParticipants);

        this.router.post("/:id/register", attendee, controller.register);
        this.router.delete("/:id/register", attendee, controller.unregister);
    }
}
