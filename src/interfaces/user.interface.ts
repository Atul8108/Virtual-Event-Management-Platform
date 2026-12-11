import { eUserRole } from "../enums/user.enum";

export interface iUser {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: eUserRole;
    createdAt: string;
}

/** The user as exposed by the API and carried on authenticated requests. */
export type iPublicUser = Omit<iUser, "passwordHash">;
