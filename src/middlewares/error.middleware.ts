import type { ErrorRequestHandler, RequestHandler } from "express";
import { eHttpStatusCode, eResponseStatus } from "../enums/server.enum";
import type { iResponse } from "../interfaces/response.interface";
import { HttpError } from "../utils/common.util";

export const notFoundHandler: RequestHandler = () => {
    throw new HttpError(eHttpStatusCode.NOT_FOUND, "Route not found.");
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    // body-parser errors (bad JSON, payload too large) carry their own 4xx status
    const status: number = err instanceof HttpError ? err.statusCode : (err.status ?? eHttpStatusCode.INTERNAL_SERVER_ERROR);
    const isClientError = status < eHttpStatusCode.INTERNAL_SERVER_ERROR;
    if (!isClientError) {
        console.error(`Unhandled error on ${req.method} ${req.originalUrl}:`, err);
    }
    const response: iResponse = { status: eResponseStatus.ERROR, message: isClientError ? err.message : "Internal server error." };
    res.status(status).json(response);
};
