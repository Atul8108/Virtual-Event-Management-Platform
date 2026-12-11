import express from "express";
import helmet from "helmet";
import { eHttpStatusCode } from "./enums/server.enum";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware";
import AuthRoute from "./routes/auth.route";
import EventRoute from "./routes/event.route";
import { sendSuccess } from "./utils/common.util";

// Kept separate from index.ts so tests can start the app on their own port.
const app = express();

app.use(helmet());
app.use(express.json());

// Welcome response, so that opening the deployed address does not look like a failure.
app.get("/", (_req, res) => {
    sendSuccess(res, eHttpStatusCode.OK, "Virtual Event Management API is running.", {
        documentation: "https://github.com/Atul8108/Virtual-Event-Management-Platform#readme",
    });
});

app.use("/", AuthRoute.instance.router);
app.use("/events", EventRoute.instance.router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
