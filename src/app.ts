import express from "express";
import helmet from "helmet";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware";
import AuthRoute from "./routes/auth.route";
import EventRoute from "./routes/event.route";

// Kept separate from index.ts so tests can start the app on their own port.
const app = express();

app.use(helmet());
app.use(express.json());

app.use("/", AuthRoute.instance.router);
app.use("/events", EventRoute.instance.router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
