import axios from "axios";

const authApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

export async function loginUser(credentials) {
  const response = await authApi.post("/auth/login", credentials);
  return response.data;
}

export async function changePassword(data) {
  const response = await authApi.post("/auth/change-password", data);
  return response.data;
}

export async function verifyOtp(data) {
  const response = await authApi.post("/auth/verify-otp", data);
  return response.data;
}

export async function resendOtp(data) {
  const response = await authApi.post("/auth/resend-otp", data);
  return response.data;
}

export async function unlockSession(data) {
  const response = await authApi.post("/auth/unlock", data);
  return response.data;
}

