import { randomUUID } from "node:crypto";
import type { iUser } from "../../interfaces/user.interface";

// ponytail: process memory, so data is lost on restart and not shared between instances. Swap this class for a database model when that matters.
export default class UserDb {
    public static instance: UserDb = new UserDb();
    private readonly users = new Map<string, iUser>();
    private constructor() {}

    public create(input: Omit<iUser, "id" | "createdAt">): iUser {
        const user: iUser = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
        this.users.set(user.id, user);
        return user;
    }

    public findById(id: string): iUser | undefined {
        return this.users.get(id);
    }

    public findByEmail(email: string): iUser | undefined {
        return [...this.users.values()].find((user) => user.email === email);
    }
}
