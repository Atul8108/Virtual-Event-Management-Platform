// End to end: the built server runs as its own process and is driven only over HTTP, with no mocks.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

let server: ChildProcess;
let baseUrl: string;
let output = "";

const freePort = async (): Promise<number> => {
    const probe = createServer().listen(0);
    await once(probe, "listening");
    const { port } = probe.address() as AddressInfo;
    probe.close();
    return port;
};

/** Emails are sent after the response, so give the server's output a moment to arrive. */
const waitForOutput = async (text: string): Promise<void> => {
    for (let attempt = 0; attempt < 200 && !output.includes(text); attempt++) {
        await sleep(25);
    }
    assert.ok(output.includes(text), `server never printed: ${text}\n--- server output ---\n${output}`);
};

before(async () => {
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ["build/index.js"], {
        // Explicit values win over any local .env; the empty SMTP_HOST prints emails instead of sending them.
        env: { ...process.env, PORT: String(port), JWT_SECRET: "e2e-secret", JWT_EXPIRES_IN: "1h", SMTP_HOST: "" },
    });
    server.stdout!.on("data", (chunk) => (output += chunk));
    server.stderr!.on("data", (chunk) => (output += chunk));
    await waitForOutput("Server is running");
});
after(() => server.kill());

const call = async (method: string, path: string, expectedStatus: number, token?: string, body?: object) => {
    const response = await fetch(baseUrl + path, {
        method,
        headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify(body),
    });
    const json = (await response.json()) as any;
    assert.equal(response.status, expectedStatus, `${method} ${path}: ${json.message}`);
    return json.data;
};

test("the server refuses to start with an invalid token lifetime", async () => {
    const bad = spawn(process.execPath, ["build/index.js"], { env: { ...process.env, PORT: "0", JWT_SECRET: "e2e-secret", JWT_EXPIRES_IN: "abc" } });
    const [code] = await once(bad, "exit", { signal: AbortSignal.timeout(5000) });
    assert.notEqual(code, 0);
});

test("an organizer publishes an event and an attendee registers for it", async (t) => {
    const password = "password123";
    let organizer: string;
    let attendee: string;
    let eventId: string;

    const signUp = async (name: string, role: string): Promise<string> => {
        const email = `${name}@example.com`;
        await call("POST", "/register", 201, undefined, { name, email, password, role });
        await waitForOutput(`[email] to=${email} subject="Welcome to Virtual Events"`);
        return (await call("POST", "/login", 200, undefined, { email, password })).token;
    };

    await t.test("both register, get a welcome email and log in", async () => {
        organizer = await signUp("organizer", "organizer");
        attendee = await signUp("attendee", "attendee");
    });

    await t.test("the organizer creates an event", async () => {
        const details = { title: "Node Summit", date: "2027-03-15", time: "18:30", description: "All about Node.js" };
        await call("POST", "/events", 401, undefined, details);
        await call("POST", "/events", 403, attendee, details);
        eventId = (await call("POST", "/events", 201, organizer, details)).event.id;
    });

    await t.test("the attendee finds it, registers and gets a confirmation email", async () => {
        const { events } = await call("GET", "/events", 200, attendee);
        assert.deepEqual(
            events.map((e: any) => e.id),
            [eventId]
        );
        await call("POST", `/events/${eventId}/register`, 201, attendee);
        await waitForOutput(`[email] to=attendee@example.com subject="You're registered: Node Summit"`);
        await call("POST", `/events/${eventId}/register`, 409, attendee);
    });

    await t.test("the organizer reschedules and the attendee sees the new time", async () => {
        await call("PUT", `/events/${eventId}`, 200, organizer, { time: "20:00" });
        const { events } = await call("GET", "/events/registrations", 200, attendee);
        assert.equal(events[0].time, "20:00");
        const { participants } = await call("GET", `/events/${eventId}/participants`, 200, organizer);
        assert.deepEqual(
            participants.map((p: any) => p.email),
            ["attendee@example.com"]
        );
    });

    await t.test("the attendee cancels", async () => {
        await call("DELETE", `/events/${eventId}/register`, 200, attendee);
        assert.equal((await call("GET", `/events/${eventId}`, 200, organizer)).event.participantCount, 0);
    });

    await t.test("the organizer deletes the event", async () => {
        await call("DELETE", `/events/${eventId}`, 200, organizer);
        await call("GET", `/events/${eventId}`, 404, attendee);
    });
});
