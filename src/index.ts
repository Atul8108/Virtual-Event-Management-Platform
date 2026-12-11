import app from "./app";
import { cEnv } from "./consts/env.const";

app.listen(cEnv.PORT, (error) => {
    if (error) {
        throw error;
    }
    console.log(`Server is running on http://localhost:${cEnv.PORT}`);
});
