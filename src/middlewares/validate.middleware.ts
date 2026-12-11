import type { RequestHandler } from "express";
import type { ObjectSchema } from "joi";
import { eHttpStatusCode } from "../enums/server.enum";
import { HttpError } from "../utils/common.util";

/** Validates req.body and replaces it with the sanitised value (trimmed, lower-cased, defaults applied). */
export const validateBody =
    (schema: ObjectSchema): RequestHandler =>
    (req, _res, next): void => {
        const { error, value } = schema.required().label("body").validate(req.body);
        if (error) {
            throw new HttpError(eHttpStatusCode.BAD_REQUEST, error.message);
        }
        req.body = value;
        next();
    };
