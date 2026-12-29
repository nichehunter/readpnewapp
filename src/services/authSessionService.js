import axios from "axios";

const authApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Replace these URLs with your actual Django endpoints.

export const refreshAccessToken = (refresh) =>
  authApi.post("/auth/token/refresh", { refresh });

export const renewSession = (sessionId, accessToken) =>
  authApi.post(
    "/auth/session/refresh",
    { session_id: sessionId },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

export const validateSession = (sessionId, accessToken) =>
  authApi.get("/auth/session/validate/", {
    params: { session_id: sessionId },
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
