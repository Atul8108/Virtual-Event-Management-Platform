import nodemailer from "nodemailer";
import { cEnv } from "../consts/env.const";
import type { iEvent } from "../interfaces/event.interface";
import type { iPublicUser } from "../interfaces/user.interface";

export default class EmailService {
    public static instance: EmailService = new EmailService();

    // Without SMTP_HOST, messages are built but not delivered; they are printed to the console.
    private readonly transporter = cEnv.SMTP_HOST
        ? nodemailer.createTransport({
              host: cEnv.SMTP_HOST,
              port: cEnv.SMTP_PORT,
              secure: cEnv.SMTP_PORT === 465,
              auth: cEnv.SMTP_USER ? { user: cEnv.SMTP_USER, pass: cEnv.SMTP_PASS } : undefined,
          })
        : nodemailer.createTransport({ jsonTransport: true });

    private constructor() {}

    /** Never rejects: a mail outage must not fail a registration that already succeeded. */
    public async send(to: string, subject: string, text: string): Promise<void> {
        try {
            await this.transporter.sendMail({ from: cEnv.MAIL_FROM, to, subject, text });
            if (!cEnv.SMTP_HOST) {
                console.log(`[email] to=${to} subject="${subject}"\n${text}`);
            }
        } catch (error) {
            console.error(`[email] failed to send "${subject}" to ${to}:`, error);
        }
    }

    public sendWelcome(user: iPublicUser): Promise<void> {
        return this.send(user.email, "Welcome to Virtual Events", `Hi ${user.name},\n\nYour ${user.role} account has been created.`);
    }

    public sendEventRegistration(user: iPublicUser, event: iEvent): Promise<void> {
        const title = event.title ?? `Event on ${event.date}`; // never the description: too long for a subject line
        return this.send(user.email, `You're registered: ${title}`, `Hi ${user.name},\n\nYou are registered for "${title}" on ${event.date} at ${event.time}.`);
    }
}
