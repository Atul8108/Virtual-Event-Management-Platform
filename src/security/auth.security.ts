import bcrypt from "bcrypt";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import jwt, { type SignOptions } from "jsonwebtoken";
import { cEnv } from "../consts/env.const";
import UserDb from "../db/memory/user.memory";
import { eHttpStatusCode } from "../enums/server.enum";
import { eUserRole } from "../enums/user.enum";
import { HttpError, toPublicUser } from "../utils/common.util";

const SALT_ROUNDS = 10;

export default class AuthSecurity {
    public static instance: AuthSecurity = new AuthSecurity();
    private constructor() {}

    public hashPassword(password: string): Promise<string> {
        return bcrypt.hash(password, SALT_ROUNDS);
    }

    public comparePassword(password: string, hash: string): Promise<boolean> {
        return bcrypt.compare(password, hash);
    }

    public signToken(userId: string): string {
        return jwt.sign({}, cEnv.JWT_SECRET, { subject: userId, expiresIn: cEnv.JWT_EXPIRES_IN as SignOptions["expiresIn"] });
    }

    public validateToken = (req: Request, _res: Response, next: NextFunction): void => {
        const [scheme, token] = (req.headers.authorization ?? "").split(" ");
        if (scheme.toLowerCase() !== "bearer" || !token) {
            throw new HttpError(eHttpStatusCode.UNAUTHORIZED, "No token provided.");
        }

        let userId: string | undefined;
        try {
            userId = (jwt.verify(token, cEnv.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload).sub;
        } catch {
            throw new HttpError(eHttpStatusCode.UNAUTHORIZED, "Invalid or expired token.");
        }

        const user = userId ? UserDb.instance.findById(userId) : undefined;
        if (!user) {
            throw new HttpError(eHttpStatusCode.UNAUTHORIZED, "User no longer exists. Please register again.");
        }
        req.user = toPublicUser(user);
        next();
    };

    /** Use after validateToken. */
    public requireRole(role: eUserRole): RequestHandler {
        return (req, _res, next): void => {
            if (req.user?.role !== role) {
                throw new HttpError(eHttpStatusCode.FORBIDDEN, `Only ${role}s can perform this action.`);
            }
            next();
        };
    }
}
