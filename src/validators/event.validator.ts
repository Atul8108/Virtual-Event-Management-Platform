import Joi from "joi";

// The round trip rejects dates that look right but do not exist, e.g. 2027-02-30.
const isRealDate: Joi.CustomValidator<string> = (value, helpers) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : helpers.error("any.invalid");
};

const fields = {
    title: Joi.string().trim().min(1).max(150),
    date: Joi.string()
        .pattern(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD")
        .custom(isRealDate),
    time: Joi.string().pattern(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:mm"),
    description: Joi.string().trim().min(1).max(2000),
};

export const createEventSchema = Joi.object(fields).fork(["date", "time", "description"], (field) => field.required());

export const updateEventSchema = Joi.object(fields).min(1);
