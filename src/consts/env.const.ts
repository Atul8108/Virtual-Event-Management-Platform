import "dotenv/config";

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
    throw new Error("JWT_SECRET is not set. Copy .env.example to .env and fill it in.");
}

// A bare number means seconds. It must be passed on as a number: jsonwebtoken reads the string "3600" as milliseconds.
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "1h";
if (!/^[1-9]\d*[smhd]?$/.test(jwtExpiresIn)) {
    throw new Error(`JWT_EXPIRES_IN "${jwtExpiresIn}" is invalid. Use seconds (3600) or a number with s, m, h or d (30m, 7d).`);
}

export const cEnv = {
    PORT: Number(process.env.PORT) || 3000,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: /^\d+$/.test(jwtExpiresIn) ? Number(jwtExpiresIn) : jwtExpiresIn,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    MAIL_FROM: process.env.MAIL_FROM || "Virtual Events <no-reply@example.com>",
};
