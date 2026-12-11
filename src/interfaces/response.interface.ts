import { eResponseStatus } from "../enums/server.enum";

export interface iResponse {
    status: eResponseStatus;
    message: string;
    data?: object;
}
