import type { Request, Response } from "express";
import UserDb from "../db/memory/user.memory";
import { eHttpStatusCode } from "../enums/server.enum";
import type { eUserRole } from "../enums/user.enum";
import AuthSecurity from "../security/auth.security";
import EmailService from "../services/email.service";
import { HttpError, sendSuccess, toPublicUser } from "../utils/common.util";

export default class AuthController {
    public static instance: AuthController = new AuthController();
    private constructor() {}

    // POST /register
    public register = async (req: Request, res: Response): Promise<void> => {
        const { name, email, password, role } = req.body as { name: string; email: string; password: string; role: eUserRole };
        const passwordHash = await AuthSecurity.instance.hashPassword(password);

        // Checked after the await so two concurrent requests cannot both claim the email.
        if (UserDb.instance.findByEmail(email)) {
            throw new HttpError(eHttpStatusCode.CONFLICT, "Email is already registered.");
        }
        const user = toPublicUser(UserDb.instance.create({ name, email, passwordHash, role }));

        void EmailService.instance.sendWelcome(user); // not awaited: the response should not wait on SMTP
        sendSuccess(res, eHttpStatusCode.CREATED, "Registration successful.", { user });
    };

    // POST /login
    public login = async (req: Request, res: Response): Promise<void> => {
        const { email, password } = req.body as { email: string; password: string };
        const user = UserDb.instance.findByEmail(email);
        if (!user || !(await AuthSecurity.instance.comparePassword(password, user.passwordHash))) {
            throw new HttpError(eHttpStatusCode.UNAUTHORIZED, "Invalid email or password.");
        }
        const token = AuthSecurity.instance.signToken(user.id);
        sendSuccess(res, eHttpStatusCode.OK, "Login successful.", { token, user: toPublicUser(user) });
    };

    // GET /me
    public profile = (req: Request, res: Response): void => {
        sendSuccess(res, eHttpStatusCode.OK, "Profile fetched.", { user: req.user });
    };
}
