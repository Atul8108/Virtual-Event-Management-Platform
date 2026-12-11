import { Router } from "express";
import AuthController from "../controllers/auth.controller";
import { validateBody } from "../middlewares/validate.middleware";
import AuthSecurity from "../security/auth.security";
import { loginSchema, registerSchema } from "../validators/auth.validator";

export default class AuthRoute {
    public static instance: AuthRoute = new AuthRoute();
    public router = Router();

    private constructor() {
        this.initializeRoutes();
    }

    private initializeRoutes(): void {
        this.router.post("/register", validateBody(registerSchema), AuthController.instance.register);
        this.router.post("/login", validateBody(loginSchema), AuthController.instance.login);
        this.router.get("/me", AuthSecurity.instance.validateToken, AuthController.instance.profile);
    }
}
