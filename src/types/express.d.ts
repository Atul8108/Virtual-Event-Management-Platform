import type { iPublicUser } from "../interfaces/user.interface";

declare global {
    namespace Express {
        interface Request {
            /** Set by AuthSecurity.validateToken. */
            user?: iPublicUser;
        }
    }
}
