import Joi from "joi";
import { eUserRole } from "../enums/user.enum";

const email = Joi.string().trim().lowercase().email({ tlds: false }).required();

export const registerSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required(),
    email,
    // bcrypt ignores everything past 72 bytes
    password: Joi.string().min(8).max(72, "utf8").required(),
    role: Joi.string()
        .valid(...Object.values(eUserRole))
        .default(eUserRole.ATTENDEE),
});

export const loginSchema = Joi.object({
    email,
    password: Joi.string().max(72, "utf8").required(),
});
