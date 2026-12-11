import type { Response } from "express";
import { eHttpStatusCode, eResponseStatus } from "../enums/server.enum";
import type { iResponse } from "../interfaces/response.interface";
import type { iPublicUser, iUser } from "../interfaces/user.interface";

/** Throw anywhere in a request; the error middleware turns it into a response. */
export class HttpError extends Error {
    constructor(
        public readonly statusCode: eHttpStatusCode,
        message: string
    ) {
        super(message);
    }
}

export const sendSuccess = (res: Response, statusCode: eHttpStatusCode, message: string, data?: object): void => {
    const response: iResponse = { status: eResponseStatus.SUCCESS, message, data };
    res.status(statusCode).json(response);
};

export const toPublicUser = ({ passwordHash: _passwordHash, ...user }: iUser): iPublicUser => user;
