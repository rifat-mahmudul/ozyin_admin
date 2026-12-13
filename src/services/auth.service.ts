import { apiRequest, setClientCsrfToken } from "@/lib/api-client";
import type {
  ActiveSessionSummary,
  LoginChallengeResponseData,
  LoginResponseData,
  UploadedImage,
  UserProfile,
} from "@/types/api";

export interface LoginPayload {
  identifier: string;
  password: string;
}

export async function loginRequest(
  payload: LoginPayload,
): Promise<LoginChallengeResponseData> {
  const res = await apiRequest<LoginChallengeResponseData>("/auth/login", {
    method: "POST",
    body: payload,
    skipAuthRefresh: true,
  });

  if (!res.data?.challengeId) {
    throw new Error("Invalid login response.");
  }

  return res.data;
}

export async function verifyLoginOtpRequest(payload: {
  challengeId: string;
  otp: string;
}): Promise<LoginResponseData> {
  const res = await apiRequest<LoginResponseData>("/auth/login/verify-otp", {
    method: "POST",
    body: payload,
    skipAuthRefresh: true,
  });

  if (!res.data) {
    throw new Error("Invalid OTP verification response.");
  }

  setClientCsrfToken(res.data.csrfToken);
  return res.data;
}

export async function resendLoginOtpRequest(
  challengeId: string,
): Promise<LoginChallengeResponseData> {
  const res = await apiRequest<LoginChallengeResponseData>(
    "/auth/login/resend-otp",
    {
      method: "POST",
      body: { challengeId },
      skipAuthRefresh: true,
    },
  );

  if (!res.data?.challengeId) {
    throw new Error("Invalid resend OTP response.");
  }

  return res.data;
}

export async function fetchCurrentUser(): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile; csrfToken?: string }>(
    "/auth/me",
  );
  if (!res.data?.user) {
    throw new Error("Unable to fetch current user.");
  }
  if (res.data.csrfToken) {
    setClientCsrfToken(res.data.csrfToken);
  }
  return res.data.user;
}

export async function updateProfileRequest(payload: {
  name?: string;
  phone?: string | null;
  avatar?: string | null;
}): Promise<UserProfile> {
  const res = await apiRequest<{ user: UserProfile }>("/auth/me", {
    method: "PATCH",
    body: payload,
  });
  if (!res.data?.user) {
    throw new Error("Unable to update profile.");
  }
  return res.data.user;
}

export async function uploadAvatarRequest(file: File): Promise<UploadedImage> {
  const formData = new FormData();
  formData.append("image", file);
  const res = await apiRequest<{ image: UploadedImage }>("/media/avatar", {
    method: "POST",
    body: formData,
  });
  if (!res.data?.image) {
    throw new Error("Invalid avatar upload response.");
  }
  return res.data.image;
}

export async function logoutRequest(): Promise<void> {
  try {
    await apiRequest("/auth/logout", {
      method: "POST",
      skipAuthRefresh: true,
    });
  } finally {
    setClientCsrfToken(null);
  }
}

export async function changePasswordRequest(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await apiRequest("/auth/change-password", {
    method: "POST",
    body: payload,
  });
  setClientCsrfToken(null);
}

export async function logoutAllSessionsRequest(): Promise<void> {
  try {
    await apiRequest("/auth/logout-all", {
      method: "POST",
    });
  } finally {
    setClientCsrfToken(null);
  }
}

export async function forgotPasswordRequest(email: string): Promise<string> {
  const res = await apiRequest<unknown>("/auth/forgot-password", {
    method: "POST",
    body: { email },
    skipAuthRefresh: true,
  });
  return res.message;
}

export async function resetPasswordRequest(payload: {
  email: string;
  otp: string;
  newPassword: string;
}): Promise<string> {
  const res = await apiRequest<unknown>("/auth/reset-password", {
    method: "POST",
    body: payload,
    skipAuthRefresh: true,
  });
  setClientCsrfToken(null);
  return res.message;
}

export async function listActiveSessions(): Promise<ActiveSessionSummary[]> {
  const res = await apiRequest<{ sessions: ActiveSessionSummary[] }>(
    "/auth/sessions",
  );
  return res.data?.sessions ?? [];
}

export async function revokeActiveSession(
  familyId: string,
): Promise<{ isCurrentRevoked: boolean }> {
  const res = await apiRequest<{ isCurrentRevoked: boolean }>(
    `/auth/sessions/${encodeURIComponent(familyId)}`,
    { method: "DELETE" },
  );
  if (res.data?.isCurrentRevoked) {
    setClientCsrfToken(null);
  }
  return res.data ?? { isCurrentRevoked: false };
}
