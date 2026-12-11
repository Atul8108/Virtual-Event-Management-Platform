// Imported before the app so the tests never depend on a local .env or send real mail.
process.env.JWT_SECRET = "test-secret";
process.env.JWT_EXPIRES_IN = "3600"; // bare number: must mean seconds
process.env.SMTP_HOST = "";
