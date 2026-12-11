import "./setup";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, describe, mock, test } from "node:test";
import jwt from "jsonwebtoken";
import app from "../src/app";
import EmailService from "../src/services/email.service";

let server: Server;
let baseUrl: string;
const sendMail = mock.method(EmailService.instance, "send", async () => {});

before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const api = async (method: string, path: string, { token, body }: { token?: string; body?: unknown } = {}) => {
    const response = await fetch(baseUrl + path, {
        method,
        headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
        body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json()) as any };
};

const signUp = async (email: string, role: string): Promise<string> => {
    const password = "password123";
    assert.equal((await api("POST", "/register", { body: { name: email, email, password, role } })).status, 201);
    return (await api("POST", "/login", { body: { email, password } })).body.data.token;
};

const newEvent = { title: "Node Summit", date: "2027-03-15", time: "18:30", description: "All about Node.js" };

describe("authentication", () => {
    const user = { name: "Asha", email: "Asha@Example.com", password: "password123" };

    test("registers a user as attendee by default, never exposes the hash, and sends an email", async () => {
        sendMail.mock.resetCalls();
        const { status, body } = await api("POST", "/register", { body: user });
        assert.equal(status, 201);
        assert.equal(body.data.user.email, "asha@example.com");
        assert.equal(body.data.user.role, "attendee");
        assert.equal(body.data.user.passwordHash, undefined);
        assert.equal(sendMail.mock.callCount(), 1);
        assert.equal(sendMail.mock.calls[0].arguments[0], "asha@example.com");
    });

    test("rejects a duplicate email, including concurrent requests", async () => {
        assert.equal((await api("POST", "/register", { body: user })).status, 409);
        const body = { ...user, email: "race@example.com" };
        const results = await Promise.all([api("POST", "/register", { body }), api("POST", "/register", { body })]);
        assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    });

    test("rejects invalid input", async () => {
        for (const body of [{}, { ...user, email: "nope" }, { ...user, password: "short" }, { ...user, role: "admin" }, "{bad json"]) {
            assert.equal((await api("POST", "/register", { body })).status, 400, JSON.stringify(body));
        }
        assert.equal((await api("POST", "/login")).status, 400);
    });

    test("logs in and returns the profile for the token", async () => {
        const login = await api("POST", "/login", { body: { email: user.email, password: user.password } });
        assert.equal(login.status, 200);
        const me = await api("GET", "/me", { token: login.body.data.token });
        assert.equal(me.body.data.user.name, "Asha");

        const { iat, exp } = jwt.decode(login.body.data.token) as jwt.JwtPayload;
        assert.equal(exp! - iat!, 3600);
        const lowerCase = await fetch(`${baseUrl}/me`, { headers: { Authorization: `bearer ${login.body.data.token}` } });
        assert.equal(lowerCase.status, 200);
    });

    test("rejects wrong credentials", async () => {
        assert.equal((await api("POST", "/login", { body: { email: user.email, password: "wrong-password" } })).status, 401);
        assert.equal((await api("POST", "/login", { body: { email: "ghost@example.com", password: "password123" } })).status, 401);
    });

    test("does not accept extra characters after a 72-byte password", async () => {
        const password = "p".repeat(72);
        await api("POST", "/register", { body: { name: "Long", email: "long@example.com", password } });
        assert.equal((await api("POST", "/login", { body: { email: "long@example.com", password } })).status, 200);
        assert.equal((await api("POST", "/login", { body: { email: "long@example.com", password: `${password}extra` } })).status, 400);
    });

    test("rejects missing, malformed and forged tokens", async () => {
        const forged = jwt.sign({ sub: "someone" }, "wrong-secret");
        for (const token of [undefined, "garbage", forged]) {
            assert.equal((await api("GET", "/events", { token })).status, 401);
        }
    });
});

describe("events and registrations", () => {
    let organizer: string;
    let otherOrganizer: string;
    let attendee: string;
    let eventId: string;

    before(async () => {
        organizer = await signUp("org@example.com", "organizer");
        otherOrganizer = await signUp("org2@example.com", "organizer");
        attendee = await signUp("att@example.com", "attendee");
    });

    test("only organizers can create events", async () => {
        assert.equal((await api("POST", "/events", { token: attendee, body: newEvent })).status, 403);
        const { status, body } = await api("POST", "/events", { token: organizer, body: newEvent });
        assert.equal(status, 201);
        assert.equal(body.data.event.participantCount, 0);
        eventId = body.data.event.id;
    });

    test("validates event fields", async () => {
        for (const change of [{ date: "2027-02-30" }, { date: "15/03/2027" }, { time: "25:00" }, { description: "" }, { organizerId: "x" }]) {
            const { status } = await api("POST", "/events", { token: organizer, body: { ...newEvent, ...change } });
            assert.equal(status, 400, JSON.stringify(change));
        }
        assert.equal((await api("PUT", `/events/${eventId}`, { token: organizer, body: {} })).status, 400);
    });

    test("lists and fetches events", async () => {
        const list = await api("GET", "/events", { token: attendee });
        assert.equal(list.body.data.events.length, 1);
        assert.equal((await api("GET", `/events/${eventId}`, { token: attendee })).body.data.event.title, "Node Summit");
        assert.equal((await api("GET", "/events/missing", { token: attendee })).status, 404);
    });

    test("only the owning organizer can update", async () => {
        assert.equal((await api("PUT", `/events/${eventId}`, { token: otherOrganizer, body: { time: "19:00" } })).status, 403);
        assert.equal((await api("PUT", `/events/${eventId}`, { token: attendee, body: { time: "19:00" } })).status, 403);
        const { status, body } = await api("PUT", `/events/${eventId}`, { token: organizer, body: { time: "19:00" } });
        assert.equal(status, 200);
        assert.equal(body.data.event.time, "19:00");
        assert.equal(body.data.event.date, newEvent.date);
    });

    test("an attendee can register once, and receives an email", async () => {
        sendMail.mock.resetCalls();
        const { status, body } = await api("POST", `/events/${eventId}/register`, { token: attendee });
        assert.equal(status, 201);
        assert.equal(body.data.event.isRegistered, true);
        assert.equal(sendMail.mock.callCount(), 1);
        assert.equal((await api("POST", `/events/${eventId}/register`, { token: attendee })).status, 409);
        assert.equal((await api("POST", `/events/${eventId}/register`, { token: organizer })).status, 403);
        assert.equal((await api("POST", "/events/missing/register", { token: attendee })).status, 404);
    });

    test("the email for an untitled event does not put the description in the subject", async () => {
        const { title: _title, ...untitled } = newEvent;
        const { id } = (await api("POST", "/events", { token: otherOrganizer, body: untitled })).body.data.event;
        sendMail.mock.resetCalls();
        await api("POST", `/events/${id}/register`, { token: attendee });
        assert.equal(sendMail.mock.calls[0].arguments[1], `You're registered: Event on ${untitled.date}`);
        await api("DELETE", `/events/${id}`, { token: otherOrganizer });
    });

    test("participants are visible to the owner only", async () => {
        const { body } = await api("GET", `/events/${eventId}/participants`, { token: organizer });
        assert.deepEqual(body.data.participants.map((p: any) => p.email), ["att@example.com"]);
        assert.equal(body.data.participants[0].passwordHash, undefined);
        assert.equal((await api("GET", `/events/${eventId}/participants`, { token: otherOrganizer })).status, 403);
        assert.equal((await api("GET", `/events/${eventId}/participants`, { token: attendee })).status, 403);
    });

    test("an attendee can view and cancel registrations", async () => {
        assert.equal((await api("GET", "/events/registrations", { token: attendee })).body.data.events.length, 1);
        assert.equal((await api("DELETE", `/events/${eventId}/register`, { token: attendee })).status, 200);
        assert.equal((await api("DELETE", `/events/${eventId}/register`, { token: attendee })).status, 404);
        assert.equal((await api("GET", "/events/registrations", { token: attendee })).body.data.events.length, 0);
    });

    test("only the owning organizer can delete", async () => {
        assert.equal((await api("DELETE", `/events/${eventId}`, { token: otherOrganizer })).status, 403);
        assert.equal((await api("DELETE", `/events/${eventId}`, { token: organizer })).status, 200);
        assert.equal((await api("GET", `/events/${eventId}`, { token: organizer })).status, 404);
    });

    test("the root address says the API is running", async () => {
        const { status, body } = await api("GET", "/");
        assert.equal(status, 200);
        assert.match(body.data.documentation, /#readme$/);
    });

    test("unknown routes return 404", async () => {
        assert.equal((await api("GET", "/nope")).status, 404);
    });
});
